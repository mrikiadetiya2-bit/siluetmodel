<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Payment extends Model
{
    protected $fillable = [
        'enrollment_id',
        'invoice',
        'amount',
        'status',
        'provider',
        'provider_reference',
        'payment_token',
        'midtrans_order_id',
        'snap_token',
        'snap_redirect_url',
        'midtrans_transaction_status',
        'midtrans_payment_type',
        'midtrans_transaction_id',
        'proof_path',
        'submitted_at',
        'paid_at',
    ];

    protected function casts(): array
    {
        return [
            'amount' => 'integer',
            'submitted_at' => 'datetime',
            'paid_at' => 'datetime',
        ];
    }

    public function enrollment(): BelongsTo
    {
        return $this->belongsTo(Enrollment::class);
    }
}
