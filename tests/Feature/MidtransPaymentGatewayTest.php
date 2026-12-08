<?php

namespace Tests\Feature;

use App\Models\Payment;
use App\Models\Program;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class MidtransPaymentGatewayTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;
    private Program $program;

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'services.midtrans.merchant_id' => 'M-TEST-123',
            'services.midtrans.client_key' => 'SB-Mid-client-TEST',
            'services.midtrans.server_key' => 'SB-Mid-server-TEST',
            'services.midtrans.is_production' => false,
            'services.fonnte.token' => 'test-fonnte-token',
            'services.fonnte.endpoint' => 'https://api.fonnte.com/send',
        ]);

        $this->admin = User::factory()->create(['role' => 'admin']);
        $this->program = Program::create([
            'title' => 'Editorial Runway Pro',
            'category' => 'Runway',
            'duration' => '8 Minggu',
            'price' => 3000000,
            'quota' => 20,
            'status' => 'Aktif',
        ]);
    }

    public function test_approved_member_can_pay_via_midtrans_snap_and_check_status_promotes_member(): void
    {
        Http::fake([
            'https://api.fonnte.com/send' => Http::response(['status' => true], 200),
            'https://app.sandbox.midtrans.com/snap/v1/transactions' => Http::response([
                'token' => 'snap-token-sandbox-abc',
                'redirect_url' => 'https://app.sandbox.midtrans.com/snap/v2/vtweb/snap-token-sandbox-abc',
            ], 201),
            'https://api.sandbox.midtrans.com/v2/*/status' => Http::response([
                'status_code' => '200',
                'transaction_status' => 'settlement',
                'fraud_status' => 'accept',
                'payment_type' => 'qris',
                'transaction_id' => 'mid-tx-9988',
                'gross_amount' => '3000000.00',
            ], 200),
        ]);

        $this->postJson('/register', [
            'name' => 'Rania Putri',
            'age' => 21,
            'height_cm' => 173,
            'weight_kg' => 52,
            'gender' => 'Perempuan',
            'program_id' => $this->program->id,
            'phone' => '081299887766',
            'email' => 'rania@example.test',
            'password' => 'rahasia123',
            'password_confirmation' => 'rahasia123',
        ])->assertCreated();

        $user = User::where('email', 'rania@example.test')->firstOrFail();
        $participant = $user->participant()->firstOrFail();
        $payment = Payment::firstOrFail();

        // 1. Before approval, creating Snap token is forbidden
        $this->postJson("/api/member-payment/{$payment->payment_token}/snap")
            ->assertStatus(403);

        // 2. Admin approves registration
        $this->actingAs($this->admin)
            ->patchJson("/api/admin/students/{$participant->id}/approve")
            ->assertOk();

        // 3. Payment detail exposes Midtrans Sandbox config
        $this->getJson("/api/member-payment/{$payment->payment_token}")
            ->assertOk()
            ->assertJsonPath('midtrans.enabled', true)
            ->assertJsonPath('midtrans.is_production', false)
            ->assertJsonPath('midtrans.client_key', 'SB-Mid-client-TEST');

        // 4. Create Snap token
        $snapRes = $this->postJson("/api/member-payment/{$payment->payment_token}/snap")
            ->assertOk()
            ->assertJsonPath('snap_token', 'snap-token-sandbox-abc');

        $orderId = $snapRes->json('order_id');
        $this->assertNotEmpty($orderId);

        // Re-requesting without refresh reuses existing Snap token without another Midtrans call
        $this->postJson("/api/member-payment/{$payment->payment_token}/snap")
            ->assertOk()
            ->assertJsonPath('order_id', $orderId);

        Http::assertSentCount(2); // 1 Fonnte approve + 1 Midtrans Snap create

        // 5. Check status -> Midtrans reports settlement -> automatically activates Member + drafts + WA
        $this->postJson("/api/member-payment/{$payment->payment_token}/check-status")
            ->assertOk()
            ->assertJsonPath('settled', true)
            ->assertJsonPath('status', 'paid')
            ->assertJsonPath('payment_type', 'qris');

        $this->assertSame('member', $user->fresh()->role);
        $this->assertDatabaseHas('portal_records', [
            'type' => 'gallery',
            'status' => 'Nonaktif',
            'data->user_id' => $user->id,
        ]);
        $this->assertDatabaseHas('portal_records', [
            'type' => 'runway',
            'status' => 'Nonaktif',
            'data->user_id' => $user->id,
        ]);
    }

    public function test_midtrans_webhook_verifies_signature_and_fulfills_idempotently(): void
    {
        Http::fake([
            'https://api.fonnte.com/send' => Http::response(['status' => true], 200),
            'https://app.sandbox.midtrans.com/snap/v1/transactions' => Http::response([
                'token' => 'snap-webhook-tok',
                'redirect_url' => 'https://app.sandbox.midtrans.com/snap/v2/vtweb/snap-webhook-tok',
            ], 201),
        ]);

        $this->postJson('/register', [
            'name' => 'Dina Marlina',
            'age' => 23,
            'height_cm' => 171,
            'weight_kg' => 54,
            'gender' => 'Perempuan',
            'program_id' => $this->program->id,
            'phone' => '081355667788',
            'email' => 'dina@example.test',
            'password' => 'rahasia123',
            'password_confirmation' => 'rahasia123',
        ])->assertCreated();

        $user = User::where('email', 'dina@example.test')->firstOrFail();
        $participant = $user->participant()->firstOrFail();
        $payment = Payment::firstOrFail();

        $this->actingAs($this->admin)
            ->patchJson("/api/admin/students/{$participant->id}/approve")
            ->assertOk();

        $snapRes = $this->postJson("/api/member-payment/{$payment->payment_token}/snap")->assertOk();
        $orderId = $snapRes->json('order_id');
        auth()->logout();

        $grossAmount = '3000000.00';
        $statusCode = '200';
        $validSignature = hash('sha512', $orderId . $statusCode . $grossAmount . 'SB-Mid-server-TEST');

        // Invalid signature must be rejected with 403
        $this->postJson('/api/midtrans/notification', [
            'order_id' => $orderId,
            'status_code' => $statusCode,
            'gross_amount' => $grossAmount,
            'transaction_status' => 'settlement',
            'signature_key' => 'tampered-signature',
        ])->assertStatus(403);

        // Valid webhook notification settles payment and promotes user to member
        $this->postJson('/api/midtrans/notification', [
            'order_id' => $orderId,
            'status_code' => $statusCode,
            'gross_amount' => $grossAmount,
            'transaction_status' => 'settlement',
            'fraud_status' => 'accept',
            'payment_type' => 'bank_transfer',
            'transaction_id' => 'mid-tx-webhook-1',
            'signature_key' => $validSignature,
        ])->assertOk()
            ->assertJsonPath('settled', true)
            ->assertJsonPath('status', 'paid');

        $this->assertSame('member', $user->fresh()->role);

        // Second duplicate webhook is idempotent and does NOT send a duplicate WhatsApp message
        $this->postJson('/api/midtrans/notification', [
            'order_id' => $orderId,
            'status_code' => $statusCode,
            'gross_amount' => $grossAmount,
            'transaction_status' => 'settlement',
            'fraud_status' => 'accept',
            'payment_type' => 'bank_transfer',
            'transaction_id' => 'mid-tx-webhook-1',
            'signature_key' => $validSignature,
        ])->assertOk();

        // Total Fonnte sends: 1 approval WA + 1 payment verified WA = 2
        $fonnteCount = collect(Http::recorded())->filter(fn ($pair) => $pair[0]->url() === 'https://api.fonnte.com/send')->count();
        $this->assertSame(2, $fonnteCount);
    }
}
