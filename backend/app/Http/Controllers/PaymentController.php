<?php

namespace App\Http\Controllers;

use App\Models\Payment;
use App\Models\Section;
use App\Services\PaymentDesk;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** What a student does with course fees, and the messages Stripe sends. */
class PaymentController extends Controller
{
    private const WITH = ['section:id,course_id,number,academic_term_id', 'section.course:id,code,name,name_en', 'section.term:id,name,name_en'];

    public function __construct(private PaymentDesk $desk) {}

    public function index(Request $request)
    {
        return ['payments' => Payment::with(self::WITH)->where('student_id', $request->user()->id)->latest('id')->get()];
    }

    public function start(Request $request, Section $section)
    {
        $section->load('course', 'term');
        abort_unless($section->course->status === 'published' && $section->term->is_current && $section->term->enrollment_open, 422, __('portal.enrollment_closed'));
        abort_unless($this->desk->owes($request->user(), $section), 422, __('portal.payment_not_needed'));
        $payment = $this->desk->start($request->user(), $section);

        return ['payment' => $payment->only(['id', 'status']), 'checkout_url' => $payment->status === 'pending' ? $payment->checkout_url : null];
    }

    public function show(Request $request, Payment $payment)
    {
        $this->own($request, $payment);
        $payment = $this->desk->refresh($payment)->load(self::WITH);

        return ['payment' => $payment, 'enrolled' => $payment->section->enrollments()->where('student_id', $payment->student_id)->where('status', '!=', 'withdrawn')->exists()];
    }

    /** Practice mode only: the student picks the outcome a bank would return. */
    public function finishDemo(Request $request, Payment $payment)
    {
        $this->own($request, $payment);
        abort_unless($payment->provider === 'demo' && $this->desk->mode() === 'demo', 404);
        $outcome = $request->validate(['outcome' => 'required|in:paid,failed'])['outcome'];
        abort_unless($this->desk->refresh($payment)->status === 'pending', 422, __('portal.payment_closed'));
        if ($outcome === 'paid') {
            $this->desk->settle($payment);
        } else {
            DB::table('payments')->where('id', $payment->id)->where('status', 'pending')->update(['status' => 'failed', 'updated_at' => now()]);
        }

        return ['payment' => $payment->refresh()->only(['id', 'status'])];
    }

    /** Public by nature, so nothing is read before the signature is checked. */
    public function webhook(Request $request)
    {
        abort_unless($this->desk->mode() === 'stripe' && $this->desk->signed($request->getContent(), (string) $request->header('Stripe-Signature')), 400);
        $session = $request->input('data.object', []);
        $payment = str_starts_with((string) $request->input('type'), 'checkout.session.') ? Payment::where('reference', $session['id'] ?? '')->first() : null;
        if ($payment && $request->input('type') === 'checkout.session.async_payment_failed') {
            Payment::whereKey($payment->id)->where('status', 'pending')->update(['status' => 'failed']);
        } elseif ($payment) {
            $this->desk->apply($payment, $session);
        }

        // Stripe repeats a message until it gets a 2xx, so events that are not ours are accepted too.
        return response()->noContent();
    }

    private function own(Request $request, Payment $payment): void
    {
        abort_unless($payment->student_id === $request->user()->id, 404);
    }
}
