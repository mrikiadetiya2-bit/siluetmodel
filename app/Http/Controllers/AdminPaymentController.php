<?php

namespace App\Http\Controllers;

use App\Models\Payment;
use App\Services\FonnteService;
use App\Services\MidtransService;
use App\Services\PaymentFulfillmentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Throwable;

class AdminPaymentController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Payment::with([
            'enrollment.participant.user:id,name,email,role',
            'enrollment.program:id,title',
        ])->latest();

        if ($status = $request->string('status')->trim()->toString()) {
            $query->where('status', $status);
        }

        return response()->json($query->paginate(min($request->integer('per_page', 50), 200)));
    }

    public function confirm(Request $request, Payment $payment, PaymentFulfillmentService $fulfillment): JsonResponse
    {
        if ($payment->status === 'paid') {
            return response()->json(['message' => 'Pembayaran sudah dikonfirmasi sebelumnya.'], 422);
        }

        $result = $fulfillment->markAsPaid($payment, [
            'provider_reference' => $request->string('reference')->toString() ?: $payment->provider_reference,
        ]);

        $payload = $result['payment']->toArray();
        $payload['whatsapp'] = $result['whatsapp'];

        return response()->json($payload);
    }

    public function syncMidtrans(Payment $payment, MidtransService $midtrans, PaymentFulfillmentService $fulfillment): JsonResponse
    {
        if (! $payment->midtrans_order_id) {
            return response()->json([
                'message' => 'Pembayaran ini belum memiliki transaksi Midtrans.',
            ], 422);
        }

        try {
            $statusPayload = $midtrans->fetchTransactionStatus($payment->midtrans_order_id);
            $syncResult = $midtrans->syncPaymentWithMidtransPayload($payment, $statusPayload, $fulfillment);

            $payload = $syncResult['payment']->toArray();
            $payload['whatsapp'] = $syncResult['whatsapp'];
            $payload['midtrans_status'] = $syncResult['transaction_status'];
            $payload['settled'] = $syncResult['settled'];

            return response()->json($payload);
        } catch (Throwable $e) {
            return response()->json([
                'message' => $e->getMessage() ?: 'Gagal memeriksa status Midtrans.',
            ], 422);
        }
    }

    public function reject(Request $request, Payment $payment, FonnteService $fonnte): JsonResponse
    {
        if ($payment->status === 'rejected') {
            return response()->json(['message' => 'Pembayaran sudah ditolak sebelumnya.'], 422);
        }

        $payment->update(['status' => 'rejected']);
        $enrollment = $payment->enrollment()->with(['participant.user', 'program'])->first();
        $enrollment?->update(['status' => 'cancelled']);
        $enrollment?->participant?->user?->syncMembershipRole();

        $waResult = ['sent' => false, 'status' => 'skipped'];
        if ($enrollment?->participant?->user && $payment->payment_token) {
            $waResult = $fonnte->sendPaymentRejected(
                $enrollment->participant->user,
                $enrollment->participant,
                $enrollment->program,
                url('/pembayaran-member/' . $payment->payment_token)
            );
        }

        $payload = $payment->refresh()->load(['enrollment.participant.user', 'enrollment.program'])->toArray();
        $payload['whatsapp'] = $waResult;

        return response()->json($payload);
    }
}
