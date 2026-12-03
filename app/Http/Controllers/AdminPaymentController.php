<?php

namespace App\Http\Controllers;

use App\Models\Payment;
use App\Services\FonnteService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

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

    public function confirm(Request $request, Payment $payment, FonnteService $fonnte): JsonResponse
    {
        if ($payment->status === 'paid') {
            return response()->json(['message' => 'Pembayaran sudah dikonfirmasi sebelumnya.'], 422);
        }

        $payment->update([
            'status' => 'paid',
            'paid_at' => now(),
            'provider_reference' => $request->string('reference') ?: $payment->provider_reference,
        ]);

        $enrollment = $payment->enrollment()->with(['participant.user', 'program'])->first();
        if ($enrollment) {
            $enrollment->update(['status' => 'confirmed']);
            if ($enrollment->participant && $enrollment->participant->approval_status !== 'approved') {
                $enrollment->participant->update([
                    'approval_status' => 'approved',
                    'approved_at' => $enrollment->participant->approved_at ?: now(),
                ]);
            }
            $enrollment->participant?->user?->syncMembershipRole();
        }

        $waResult = ['sent' => false, 'status' => 'skipped'];
        if ($enrollment?->participant?->user) {
            $waResult = $fonnte->sendPaymentVerified(
                $enrollment->participant->user,
                $enrollment->participant,
                $enrollment->program,
                url('/login')
            );
        }

        $payload = $payment->refresh()->load(['enrollment.participant.user', 'enrollment.program'])->toArray();
        $payload['whatsapp'] = $waResult;

        return response()->json($payload);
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
