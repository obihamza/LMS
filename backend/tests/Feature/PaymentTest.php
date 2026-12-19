<?php

namespace Tests\Feature;

use App\Models\Payment;
use App\Models\Section;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request as Sent;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/** No test reaches Stripe. Its replies are faked, and any other outside call fails the test. */
class PaymentTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Http::preventStrayRequests();
        config(['services.payments' => ['mode' => 'off', 'key' => 'sk_test_x', 'webhook_secret' => 'whsec_x', 'currency' => 'usd', 'return_url' => 'http://site.test']]);
    }

    private function mode(string $mode): void
    {
        config(['services.payments.mode' => $mode]);
    }

    private function premium(array $data = []): Section
    {
        return $this->section(null, $data, $this->course(['price' => 40]));
    }

    private function checkout(array $data = []): array
    {
        return $data + ['id' => 'cs_1', 'url' => 'https://checkout.stripe.com/c/1', 'status' => 'open', 'payment_status' => 'unpaid', 'amount_total' => 4000, 'currency' => 'usd', 'payment_intent' => 'pi_1'];
    }

    private function paidPayment(User $student, Section $section): Payment
    {
        $this->mode('demo');
        $id = $this->actingAs($student)->postJson("/api/sections/$section->id/pay")->assertOk()->json('payment.id');
        $this->postJson("/api/payments/$id/demo", ['outcome' => 'paid'])->assertOk()->assertJsonPath('payment.status', 'paid');

        return Payment::find($id);
    }

    private function hook(array $event, string $secret = 'whsec_x', int $age = 0)
    {
        $body = json_encode($event);
        $time = now()->timestamp - $age;

        return $this->call('POST', '/api/payments/webhook', [], [], [], ['CONTENT_TYPE' => 'application/json', 'HTTP_ACCEPT' => 'application/json', 'HTTP_STRIPE_SIGNATURE' => "t=$time,v1=".hash_hmac('sha256', "$time.$body", $secret)], $body);
    }

    public function test_while_payments_are_off_every_course_is_free(): void
    {
        $section = $this->premium();
        $this->getJson("/api/catalog/$section->course_id")->assertJsonPath('course.fee', null)->assertJsonPath('sections.0.must_pay', false)->assertJsonMissingPath('course.price');
        $this->actingAs($this->person('student'))->postJson("/api/sections/$section->id/pay")->assertUnprocessable();
        $this->postJson("/api/sections/$section->id/enroll")->assertCreated();
    }

    public function test_a_premium_course_opens_only_after_payment_and_free_courses_stay_free(): void
    {
        $this->mode('demo');
        $student = $this->person('student');
        $section = $this->premium();
        $free = $this->section();
        $this->actingAs($student)->postJson("/api/sections/$free->id/enroll")->assertCreated();
        $this->postJson("/api/sections/$free->id/pay")->assertUnprocessable();
        $this->postJson("/api/sections/$section->id/enroll")->assertUnprocessable();
        $this->getJson("/api/sections/$section->id")->assertForbidden();

        $id = $this->postJson("/api/sections/$section->id/pay")->assertOk()->json('payment.id');
        $this->assertSame($id, $this->postJson("/api/sections/$section->id/pay")->json('payment.id'));
        $this->postJson("/api/payments/$id/demo", ['outcome' => 'failed'])->assertOk();
        $this->getJson("/api/sections/$section->id")->assertForbidden();

        $this->paidPayment($student, $section);
        $this->getJson("/api/sections/$section->id")->assertOk();
    }

    public function test_the_practice_mode_is_refused_in_production_and_live_keys_are_refused_everywhere(): void
    {
        $section = $this->premium();
        $this->mode('stripe');
        config(['services.payments.key' => 'sk_live_x']);
        $this->getJson("/api/catalog/$section->course_id")->assertJsonPath('course.fee', null);
        $this->mode('demo');
        $this->app['env'] = 'production';
        $this->getJson("/api/catalog/$section->course_id")->assertJsonPath('course.fee', null);
    }

    public function test_stripe_receives_the_server_price_and_no_personal_data(): void
    {
        $this->mode('stripe');
        Http::fake(['api.stripe.com/v1/checkout/sessions' => Http::response($this->checkout())]);
        $student = $this->person('student');
        $section = $this->premium();
        $this->actingAs($student)->postJson("/api/sections/$section->id/pay", ['amount' => 1, 'price' => 1])->assertOk()->assertJsonPath('checkout_url', 'https://checkout.stripe.com/c/1');
        Http::assertSent(fn (Sent $r) => str_contains(urldecode($r->body()), '[unit_amount]=4000') && ! str_contains(urldecode($r->body()), $student->email) && $r->hasHeader('Idempotency-Key'));
        $this->assertSame(40.0, Payment::first()->amount);
    }

    public function test_an_expired_checkout_does_not_enroll_the_student(): void
    {
        $this->mode('stripe');
        Http::fake([
            'api.stripe.com/v1/checkout/sessions' => Http::response($this->checkout()),
            'api.stripe.com/v1/checkout/sessions/cs_1' => Http::response($this->checkout(['status' => 'expired'])),
        ]);
        $section = $this->premium();
        $this->actingAs($this->person('student'))->postJson("/api/sections/$section->id/pay")->assertOk();
        $id = Payment::first()->id;
        $this->getJson("/api/payments/$id")->assertOk()->assertJsonPath('payment.status', 'expired')->assertJsonPath('enrolled', false);
        $this->getJson("/api/sections/$section->id")->assertForbidden();
    }

    public function test_student_and_payment_staff_see_the_same_state_after_checkout_and_refund(): void
    {
        $this->mode('stripe');
        $student = $this->person('student');
        $staff = $this->person('admin', 'active', ['payments']);
        $section = $this->premium();
        Http::fake([
            'api.stripe.com/v1/checkout/sessions' => Http::response($this->checkout()),
            'api.stripe.com/v1/checkout/sessions/cs_1' => Http::response($this->checkout(['status' => 'complete', 'payment_status' => 'paid'])),
            'api.stripe.com/v1/refunds' => Http::response(['id' => 're_test']),
        ]);
        $id = $this->actingAs($student)->postJson("/api/sections/$section->id/pay")->assertOk()->json('payment.id');
        $this->getJson("/api/payments/$id")->assertOk()->assertJsonPath('enrolled', true)->assertJsonPath('payment.status', 'paid');
        $this->actingAs($staff)->getJson('/api/admin/payments')->assertOk()->assertJsonPath('payments.data.0.status', 'paid');
        $this->postJson("/api/admin/payments/$id/refund")->assertOk();
        $this->getJson('/api/admin/payments')->assertOk()->assertJsonPath('payments.data.0.status', 'refunded');
        $this->actingAs($student)->getJson("/api/payments/$id")->assertOk()->assertJsonPath('enrolled', false)->assertJsonPath('payment.status', 'refunded');
    }

    public function test_a_signed_webhook_settles_once_and_a_forged_one_does_nothing(): void
    {
        $this->mode('stripe');
        Http::fake(['api.stripe.com/v1/checkout/sessions' => Http::response($this->checkout())]);
        $student = $this->person('student');
        $section = $this->premium();
        $this->actingAs($student)->postJson("/api/sections/$section->id/pay")->assertOk();
        $event = ['type' => 'checkout.session.completed', 'data' => ['object' => $this->checkout(['status' => 'complete', 'payment_status' => 'paid'])]];

        $this->hook($event, 'wrong')->assertBadRequest();
        $this->hook($event, 'whsec_x', 600)->assertBadRequest();
        $this->hook(array_replace_recursive($event, ['data' => ['object' => ['amount_total' => 1]]]))->assertNoContent();
        $this->assertSame('pending', Payment::first()->status);

        $this->hook($event)->assertNoContent();
        $this->hook($event)->assertNoContent();
        $this->assertSame('paid', Payment::first()->status);
        $this->assertSame(1, $section->enrollments()->where('status', 'enrolled')->count());
        $this->assertSame(1, $student->notifications()->count());
    }

    public function test_returning_from_stripe_works_without_a_webhook(): void
    {
        $this->mode('stripe');
        Http::fake(['api.stripe.com/v1/checkout/sessions' => Http::response($this->checkout()), 'api.stripe.com/v1/checkout/sessions/cs_1' => Http::response($this->checkout(['status' => 'complete', 'payment_status' => 'paid']))]);
        $section = $this->premium();
        $id = $this->actingAs($this->person('student'))->postJson("/api/sections/$section->id/pay")->json('payment.id');
        $this->getJson("/api/payments/$id")->assertOk()->assertJsonPath('payment.status', 'paid')->assertJsonPath('enrolled', true)->assertJsonMissingPath('payment.reference');
        $this->actingAs($this->person('student'))->getJson("/api/payments/$id")->assertNotFound();
    }

    public function test_an_outage_charges_nobody_and_says_so(): void
    {
        $this->mode('stripe');
        Http::fake(['*' => Http::response([], 500)]);
        $section = $this->premium();
        $this->actingAs($this->person('student'))->postJson("/api/sections/$section->id/pay")->assertServiceUnavailable();
        $this->assertSame('failed', Payment::first()->status);
    }

    public function test_an_open_payment_page_keeps_the_last_seat(): void
    {
        $this->mode('demo');
        $section = $this->premium(['capacity' => 1]);
        $this->actingAs($this->person('student'))->postJson("/api/sections/$section->id/pay")->assertOk();
        $this->actingAs($this->person('student'))->postJson("/api/sections/$section->id/pay")->assertUnprocessable();
        $this->travel(32)->minutes();
        $this->postJson("/api/sections/$section->id/pay")->assertOk();
    }

    public function test_money_without_a_seat_waits_for_a_refund_decision(): void
    {
        $student = $this->person('student');
        $section = $this->premium();
        $payment = $this->paidPayment($student, $section);
        $section->enrollments()->update(['status' => 'withdrawn']);

        $this->actingAs($this->person('admin', 'active', ['reports']))->postJson("/api/admin/payments/$payment->id/refund")->assertForbidden();
        $this->actingAs($this->person('admin', 'active', ['payments']))->getJson('/api/admin/dashboard')->assertJsonPath('decisions.0.kind', 'payment');
        $this->postJson("/api/admin/payments/$payment->id/refund")->assertOk();
        $this->postJson("/api/admin/payments/$payment->id/refund")->assertUnprocessable();
        $this->getJson('/api/admin/dashboard')->assertJsonCount(0, 'decisions');
        $this->assertSame('refunded', $payment->fresh()->status);
        $this->actingAs($student)->postJson("/api/sections/$section->id/enroll")->assertUnprocessable();
    }

    public function test_a_refund_ends_the_enrolment_and_calls_stripe_once(): void
    {
        $this->mode('stripe');
        $student = $this->person('student');
        $section = $this->premium();
        $this->enroll($student, $section);
        $payment = Payment::create(['student_id' => $student->id, 'section_id' => $section->id, 'amount' => 40, 'currency' => 'usd', 'provider' => 'stripe', 'status' => 'paid', 'reference' => 'cs_1', 'expires_at' => now(), 'paid_at' => now()]);
        Http::fake(['api.stripe.com/v1/checkout/sessions/cs_1' => Http::response($this->checkout()), 'api.stripe.com/v1/refunds' => Http::response(['id' => 're_1'])]);
        $this->actingAs($this->person('admin'))->postJson("/api/admin/payments/$payment->id/refund")->assertOk();
        Http::assertSent(fn (Sent $r) => str_ends_with($r->url(), '/refunds') && $r['payment_intent'] === 'pi_1');
        $this->assertSame('withdrawn', $section->enrollments()->first()->status);
    }
}
