<?php

namespace App\Services;

use App\Models\Enrollment;
use App\Models\Payment;
use App\Models\Section;
use App\Models\User;
use App\Notifications\PortalNotice;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * Course fees. Off by default, and then every course is free.
 *
 * "stripe" sends the student to Stripe's own page and accepts test keys only. "demo" needs no account and moves
 * no money. Card details never reach this server in either mode.
 */
class PaymentDesk
{
    /** Stripe does not accept a shorter life for a checkout page. */
    private const CHECKOUT_MINUTES = 31;

    private const THREE_DECIMALS = ['bhd', 'iqd', 'jod', 'kwd', 'lyd', 'omr', 'tnd'];

    public function __construct(private Registrar $registrar) {}

    public function mode(): string
    {
        return match (config('services.payments.mode')) {
            'demo' => app()->isProduction() ? 'off' : 'demo',
            'stripe' => preg_match('/^(sk|rk)_test_/', (string) config('services.payments.key')) ? 'stripe' : 'off',
            default => 'off',
        };
    }

    public function enabled(): bool
    {
        return $this->mode() !== 'off';
    }

    public function currency(): string
    {
        return strtolower((string) config('services.payments.currency'));
    }

    /** @return array{amount: float, currency: string}|null */
    public function fee(?float $price): ?array
    {
        return $this->enabled() && $price > 0 ? ['amount' => $price, 'currency' => $this->currency()] : null;
    }

    /** A student who paid for a section and then withdrew does not pay for it again, unless the fee was returned. */
    public function owes(?User $student, Section $section): bool
    {
        return $this->fee($section->course->price) !== null
            && ! ($student && Payment::where(['student_id' => $student->id, 'section_id' => $section->id, 'status' => 'paid'])->exists());
    }

    /** Opens a payment, or returns the one already open. */
    public function start(User $student, Section $section): Payment
    {
        // Two quick clicks must not open two checkout pages.
        return Cache::lock("payment-start-$student->id", 60)->block(10, fn () => $this->open($student, $section));
    }

    private function open(User $student, Section $section): Payment
    {
        foreach (Payment::where(['student_id' => $student->id, 'section_id' => $section->id, 'status' => 'pending'])->get() as $open) {
            $open = $this->refresh($open);
            $usable = $open->status === 'pending' && $open->expires_at->isFuture() && $open->provider === $this->mode()
                && $open->amount === $section->course->price && $open->currency === $this->currency();
            if ($open->status === 'paid' || $usable) {
                return $open;
            }
            $this->close($open);
        }

        $payment = DB::transaction(function () use ($student, $section) {
            // Refuses a full section or a missing prerequisite before any money is involved.
            $this->registrar->check($student, $section);

            return Payment::create([
                'student_id' => $student->id, 'section_id' => $section->id, 'amount' => $section->course->price, 'currency' => $this->currency(),
                'provider' => $this->mode(), 'status' => 'pending', 'expires_at' => now()->addMinutes(self::CHECKOUT_MINUTES),
            ]);
        });
        if ($payment->provider === 'demo') {
            return $payment;
        }

        $back = rtrim(config('services.payments.return_url'), '/')."/app/payments/$payment->id";
        try {
            $session = $this->stripe("velmont-checkout-$payment->id-".$payment->created_at->timestamp)->post('checkout/sessions', [
                'mode' => 'payment', 'client_reference_id' => $payment->id, 'success_url' => $back, 'cancel_url' => $back, 'expires_at' => $payment->expires_at->timestamp,
                'line_items' => [['quantity' => 1, 'price_data' => [
                    'currency' => $payment->currency, 'unit_amount' => $this->minor($payment), 'product_data' => ['name' => "{$section->course->code} {$section->course->name_en}"],
                ]]],
            ])->json();
        } catch (ConnectionException|RequestException $e) {
            $payment->update(['status' => 'failed']);
            $this->unavailable($e);
        }
        $payment->update(['reference' => $session['id'], 'checkout_url' => $session['url']]);

        return $payment;
    }

    /** Asks Stripe for the state of an open payment, so the site is right even where webhooks cannot reach it. */
    public function refresh(Payment $payment): Payment
    {
        if ($payment->status !== 'pending') {
            return $payment;
        }
        if ($payment->provider === 'demo') {
            if ($payment->expires_at->isPast()) {
                $payment->update(['status' => 'expired']);
            }

            return $payment;
        }
        if (! $payment->reference || $this->mode() !== 'stripe') {
            return $payment;
        }
        try {
            $this->apply($payment, $this->stripe()->get("checkout/sessions/$payment->reference")->json());
        } catch (ConnectionException|RequestException $e) {
            Log::warning('Could not check a payment', ['payment' => $payment->id, 'error' => $e->getMessage()]);
        }

        return $payment->refresh();
    }

    /** Copies the state of a Stripe checkout session onto our record. */
    public function apply(Payment $payment, array $session): void
    {
        if (($session['payment_status'] ?? null) === 'paid') {
            $matches = (int) $session['amount_total'] === $this->minor($payment) && $session['currency'] === $payment->currency && $session['id'] === $payment->reference;
            if (! $matches) {
                Log::error('A payment does not match its record', ['payment' => $payment->id]);

                return;
            }
            $this->settle($payment);
        } elseif (($session['status'] ?? null) === 'expired') {
            Payment::whereKey($payment->id)->where('status', 'pending')->update(['status' => 'expired']);
        }
    }

    /** Records the money once, then enrols. Safe to call again for the same payment. */
    public function settle(Payment $payment): void
    {
        DB::transaction(function () use ($payment) {
            $row = Payment::lockForUpdate()->findOrFail($payment->id);
            if (in_array($row->status, ['paid', 'refunded'])) {
                return;
            }
            $row->update(['status' => 'paid', 'paid_at' => now()]);
            $row->load('student', 'section.course');
            try {
                $this->registrar->enroll($row->student, $row->section);
                $row->student->notify(new PortalNotice(__('portal.notice.paid'), $row->section->course->name, "/app/payments/$row->id"));
            } catch (HttpException $e) {
                // The seat went in the meantime. The payment now waits for a refund decision in the Computer Center.
                $row->student->notify(new PortalNotice(__('portal.notice.paid_no_seat'), $e->getMessage(), "/app/payments/$row->id"));
            }
        });
        $payment->refresh();
    }

    /** Returns the whole fee and ends the enrolment it paid for. */
    public function refund(Payment $payment): void
    {
        abort_unless($payment->status === 'paid', 422, __('portal.payment_not_refundable'));
        abort_if($this->enrollment($payment)?->status === 'completed', 422, __('portal.payment_course_done'));
        if ($payment->provider === 'stripe') {
            abort_unless($this->mode() === 'stripe', 422, __('portal.payment_off'));
            try {
                $intent = $this->stripe()->get("checkout/sessions/$payment->reference")->json('payment_intent');
                $this->stripe("velmont-refund-$payment->reference")->post('refunds', ['payment_intent' => $intent]);
            } catch (ConnectionException|RequestException $e) {
                $this->unavailable($e);
            }
        }
        $this->markRefunded($payment);
    }

    public function markRefunded(Payment $payment): void
    {
        DB::transaction(function () use ($payment) {
            $row = Payment::lockForUpdate()->findOrFail($payment->id);
            if ($row->status !== 'paid') {
                return;
            }
            $row->update(['status' => 'refunded', 'refunded_at' => now()]);
            $enrollment = $this->enrollment($row);
            if ($enrollment?->status === 'enrolled') {
                $enrollment->update(['status' => 'withdrawn']);
            }
            $row->student->notify(new PortalNotice(__('portal.notice.refunded'), $row->section->course->name, "/app/payments/$row->id"));
        });
        $payment->refresh();
    }

    /** Money received without a running enrolment: the course filled up first, or the student withdrew. */
    public function unmatched(): Collection
    {
        return Payment::with('student:id,name', 'section.course:id,code,name,name_en')->where('status', 'paid')
            ->whereNotExists(fn ($q) => $q->from('enrollments')->whereColumn('enrollments.student_id', 'payments.student_id')->whereColumn('enrollments.section_id', 'payments.section_id')->where('enrollments.status', '!=', 'withdrawn'))
            ->orderBy('paid_at')->get();
    }

    /** Checks that a webhook call was signed by Stripe in the last five minutes. */
    public function signed(string $body, string $header): bool
    {
        $secret = (string) config('services.payments.webhook_secret');
        preg_match('/(?:^|,)t=(\d+)/', $header, $time);
        preg_match_all('/(?:^|,)v1=([0-9a-f]{64})/', $header, $signatures);
        if ($secret === '' || ! $time || abs(now()->timestamp - (int) $time[1]) > 300) {
            return false;
        }
        $expected = hash_hmac('sha256', "$time[1].$body", $secret);

        return collect($signatures[1])->contains(fn ($given) => hash_equals($expected, $given));
    }

    private function enrollment(Payment $payment): ?Enrollment
    {
        return Enrollment::where(['student_id' => $payment->student_id, 'section_id' => $payment->section_id])->first();
    }

    /** Ends a checkout page that should no longer take money. */
    private function close(Payment $payment): void
    {
        if ($payment->provider === 'stripe' && $payment->status === 'pending' && $payment->reference && $this->mode() === 'stripe') {
            try {
                $this->stripe()->post("checkout/sessions/$payment->reference/expire");
            } catch (ConnectionException|RequestException $e) {
                // The old page may still be payable, so a second one must not open beside it.
                $this->unavailable($e);
            }
        }
        Payment::whereKey($payment->id)->where('status', 'pending')->update(['status' => 'expired']);
    }

    private function minor(Payment $payment): int
    {
        return (int) round($payment->amount * (in_array($payment->currency, self::THREE_DECIMALS) ? 1000 : 100));
    }

    private function stripe(?string $once = null): PendingRequest
    {
        return Http::baseUrl('https://api.stripe.com/v1')->withToken(config('services.payments.key'))->asForm()->timeout(20)->throw()
            ->when($once, fn ($http) => $http->withHeaders(['Idempotency-Key' => config('app.name')."-$once-".substr(sha1(config('app.key')), 0, 12)]));
    }

    private function unavailable(\Throwable $e): never
    {
        Log::error('Payment service call failed', ['error' => $e->getMessage()]);
        abort(503, __('portal.payment_unavailable'));
    }
}
