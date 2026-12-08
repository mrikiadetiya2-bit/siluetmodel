<?php

namespace App\Services;

use App\Models\Payment;
use Illuminate\Support\Facades\DB;

class PaymentFulfillmentService
{
    public function __construct(
        private readonly FonnteService $fonnte,
        private readonly MemberShowcaseService $showcase,
    ) {}

    /**
     * Mark a payment as paid, promote the applicant to Member, provision showcase drafts,
     * and send WhatsApp confirmation outside the database transaction (idempotent).
     *
     * @return array{payment: Payment, whatsapp: array, newly_paid: bool}
     */
    public function markAsPaid(Payment $payment, array $attributes = []): array
    {
        $txResult = DB::transaction(function () use ($payment, $attributes) {
            $lockedPayment = Payment::query()->lockForUpdate()->findOrFail($payment->id);
            $alreadyPaid = $lockedPayment->status === 'paid';

            $updatePayload = array_filter([
                'provider' => $attributes['provider'] ?? null,
                'provider_reference' => $attributes['provider_reference'] ?? null,
                'midtrans_order_id' => $attributes['midtrans_order_id'] ?? null,
                'midtrans_transaction_status' => $attributes['midtrans_transaction_status'] ?? null,
                'midtrans_payment_type' => $attributes['midtrans_payment_type'] ?? null,
                'midtrans_transaction_id' => $attributes['midtrans_transaction_id'] ?? null,
            ], fn ($v) => $v !== null);

            if (! $alreadyPaid) {
                $updatePayload['status'] = 'paid';
                $updatePayload['paid_at'] = $lockedPayment->paid_at ?: now();
            }

            if (! empty($updatePayload)) {
                $lockedPayment->update($updatePayload);
            }

            $enrollment = $lockedPayment->enrollment()->with(['participant.user', 'program'])->first();
            if ($enrollment) {
                if ($enrollment->status !== 'completed') {
                    $enrollment->update(['status' => 'confirmed']);
                }
                if ($enrollment->participant && $enrollment->participant->approval_status !== 'approved') {
                    $enrollment->participant->update([
                        'approval_status' => 'approved',
                        'approved_at' => $enrollment->participant->approved_at ?: now(),
                    ]);
                }
                if ($enrollment->participant?->user) {
                    $enrollment->participant->user->syncMembershipRole();
                    $this->showcase->ensureDraftRecordsForMember(
                        $enrollment->participant->user,
                        $enrollment->participant,
                        $enrollment->program,
                    );
                }
            }

            return [
                'payment' => $lockedPayment->fresh(['enrollment.participant.user', 'enrollment.program']),
                'enrollment' => $enrollment,
                'already_paid' => $alreadyPaid,
            ];
        });

        $waResult = ['sent' => false, 'status' => 'skipped'];
        $enrollment = $txResult['enrollment'];
        if (! $txResult['already_paid'] && $enrollment?->participant?->user) {
            $waResult = $this->fonnte->sendPaymentVerified(
                $enrollment->participant->user,
                $enrollment->participant,
                $enrollment->program,
                url('/login')
            );
        }

        return [
            'payment' => $txResult['payment'],
            'whatsapp' => $waResult,
            'newly_paid' => ! $txResult['already_paid'],
        ];
    }
}
