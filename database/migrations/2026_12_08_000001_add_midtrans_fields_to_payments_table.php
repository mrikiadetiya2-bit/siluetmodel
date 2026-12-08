<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            $table->string('midtrans_order_id', 100)->nullable()->unique()->after('payment_token');
            $table->string('snap_token', 255)->nullable()->after('midtrans_order_id');
            $table->string('snap_redirect_url', 500)->nullable()->after('snap_token');
            $table->string('midtrans_transaction_status', 40)->nullable()->after('snap_redirect_url');
            $table->string('midtrans_payment_type', 50)->nullable()->after('midtrans_transaction_status');
            $table->string('midtrans_transaction_id', 100)->nullable()->after('midtrans_payment_type');
        });
    }

    public function down(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            $table->dropUnique(['midtrans_order_id']);
            $table->dropColumn([
                'midtrans_order_id',
                'snap_token',
                'snap_redirect_url',
                'midtrans_transaction_status',
                'midtrans_payment_type',
                'midtrans_transaction_id',
            ]);
        });
    }
};
