<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('participants', function (Blueprint $table) {
            $table->unsignedSmallInteger('age')->nullable()->after('phone');
            $table->unsignedSmallInteger('height_cm')->nullable()->after('age');
            $table->unsignedSmallInteger('weight_kg')->nullable()->after('height_cm');
            $table->string('gender', 20)->nullable()->after('weight_kg');
            $table->foreignId('preferred_program_id')->nullable()->after('gender')->constrained('programs')->nullOnDelete();
            $table->string('approval_status', 30)->default('pending')->index()->after('preferred_program_id');
            $table->timestamp('approved_at')->nullable()->after('approval_status');
            $table->text('rejection_reason')->nullable()->after('approved_at');
        });

        Schema::table('payments', function (Blueprint $table) {
            $table->string('payment_token', 80)->nullable()->unique()->after('provider_reference');
            $table->string('proof_path', 255)->nullable()->after('payment_token');
            $table->timestamp('submitted_at')->nullable()->after('proof_path');
        });
    }

    public function down(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            $table->dropUnique(['payment_token']);
            $table->dropColumn(['payment_token', 'proof_path', 'submitted_at']);
        });

        Schema::table('participants', function (Blueprint $table) {
            $table->dropConstrainedForeignId('preferred_program_id');
            $table->dropIndex(['approval_status']);
            $table->dropColumn([
                'age',
                'height_cm',
                'weight_kg',
                'gender',
                'approval_status',
                'approved_at',
                'rejection_reason',
            ]);
        });
    }
};
