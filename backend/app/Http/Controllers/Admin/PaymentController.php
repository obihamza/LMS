<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Course;
use App\Models\Payment;
use App\Services\PaymentDesk;
use Illuminate\Http\Request;

class PaymentController extends Controller
{
    public function index(Request $request, PaymentDesk $desk)
    {
        $status = $request->validate(['status' => 'nullable|in:pending,paid,failed,expired,refunded'])['status'] ?? null;

        return [
            'mode' => $desk->mode(), 'currency' => $desk->currency(),
            'premium' => Course::whereNotNull('price')->where('price', '>', 0)->orderBy('code')->get(['id', 'code', 'name', 'name_en', 'price'])->makeVisible('price'),
            'totals' => Payment::selectRaw('status, currency, count(*) as count, sum(amount) as amount')->whereIn('status', ['paid', 'refunded', 'pending'])->groupBy('status', 'currency')->get()
                ->map(fn ($r) => ['status' => $r->status, 'currency' => $r->currency, 'count' => (int) $r->count, 'amount' => (float) $r->amount]),
            'payments' => Payment::with('student:id,name', 'section:id,course_id,number', 'section.course:id,code,name,name_en')->when($status, fn ($q) => $q->where('status', $status))->latest('id')->paginate($this->pageSize($request, 20)),
        ];
    }

    public function refund(Payment $payment, PaymentDesk $desk)
    {
        $desk->refund($payment);
        AuditLog::record('payment.refunded', $payment, ['status' => 'paid'], ['status' => 'refunded', 'amount' => $payment->amount, 'currency' => $payment->currency]);

        return $this->message('payment_refunded');
    }
}
