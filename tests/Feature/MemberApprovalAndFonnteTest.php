<?php

namespace Tests\Feature;

use App\Models\Participant;
use App\Models\Payment;
use App\Models\Program;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class MemberApprovalAndFonnteTest extends TestCase
{
    use RefreshDatabase;

    public function test_full_registration_approval_fonnte_payment_and_member_login_flow(): void
    {
        Storage::fake('public');
        config([
            'services.fonnte.token' => 'test-fonnte-token',
            'services.fonnte.endpoint' => 'https://api.fonnte.com/send',
            'services.fonnte.country_code' => '62',
        ]);
        Http::fake([
            'https://api.fonnte.com/send' => Http::response(['status' => true, 'id' => ['wa-msg-1']], 200),
        ]);

        $admin = User::factory()->create(['role' => 'admin']);
        $program = Program::create([
            'title' => 'Basic Modeling Intensive',
            'category' => 'Basic Modeling',
            'duration' => '8 Minggu',
            'price' => 2500000,
            'quota' => 20,
            'status' => 'Aktif',
        ]);

        // 1. User submits full registration form (nama, umur, tb/bb, gender, jenis kelas, no hp, email, pw, konfirmasi pw)
        $regRes = $this->postJson('/register', [
            'name' => 'Ayu Lestari',
            'age' => 20,
            'height_cm' => 172,
            'weight_kg' => 53,
            'gender' => 'Perempuan',
            'program_id' => $program->id,
            'phone' => '081234567899',
            'email' => 'ayu@example.test',
            'password' => 'rahasia123',
            'password_confirmation' => 'rahasia123',
        ]);

        $regRes->assertCreated()->assertJsonPath('approval_status', 'pending');
        // Must NOT auto-login after registering
        $this->assertGuest();

        $user = User::where('email', 'ayu@example.test')->firstOrFail();
        $participant = Participant::where('user_id', $user->id)->firstOrFail();
        $this->assertSame(20, $participant->age);
        $this->assertSame(172, $participant->height_cm);
        $this->assertSame(53, $participant->weight_kg);
        $this->assertSame('Perempuan', $participant->gender);
        $this->assertSame($program->id, $participant->preferred_program_id);
        $this->assertSame('pending', $participant->approval_status);

        // 2. Trying to login before Admin approval must be rejected
        $this->postJson('/login', [
            'email' => 'ayu@example.test',
            'password' => 'rahasia123',
        ])->assertStatus(403)->assertJsonPath('status_code', 'pending_approval');
        $this->assertGuest();

        // 3. Admin approves the applicant -> triggers Fonnte WhatsApp with payment URL
        $approveRes = $this->actingAs($admin)
            ->patchJson("/api/admin/students/{$participant->id}/approve")
            ->assertOk()
            ->assertJsonPath('whatsapp.sent', true)
            ->assertJsonPath('whatsapp.target', '6281234567899');

        $paymentUrl = $approveRes->json('payment_url');
        $this->assertNotEmpty($paymentUrl);
        $this->assertSame('approved', $participant->fresh()->approval_status);

        Http::assertSent(function ($request) {
            return $request->url() === 'https://api.fonnte.com/send'
                && $request->header('Authorization')[0] === 'test-fonnte-token'
                && $request['target'] === '6281234567899'
                && str_contains($request['message'], 'DISETUJUI');
        });

        // 4. Approved but NOT YET PAID -> login returns 403 payment_required with payment_url
        auth()->logout();
        $this->postJson('/login', [
            'email' => 'ayu@example.test',
            'password' => 'rahasia123',
        ])->assertStatus(403)
            ->assertJsonPath('status_code', 'payment_required')
            ->assertJsonPath('payment_url', $paymentUrl);

        // 5. User opens payment page & submits transfer proof
        $payment = Payment::firstOrFail();
        $this->get("/pembayaran-member/{$payment->payment_token}")->assertOk();
        $this->getJson("/api/member-payment/{$payment->payment_token}")
            ->assertOk()
            ->assertJsonPath('applicant.name', 'Ayu Lestari')
            ->assertJsonPath('program.title', 'Basic Modeling Intensive');

        $this->post("/api/member-payment/{$payment->payment_token}", [
            'provider' => 'Transfer Bank BCA',
            'provider_reference' => 'Ayu Lestari',
            'proof' => UploadedFile::fake()->create('bukti-tf.jpg', 120, 'image/jpeg'),
        ], ['Accept' => 'application/json'])->assertOk();

        // 6. Admin verifies/confirms full payment -> sends Fonnte WA & promotes user to 'member'
        $this->actingAs($admin)
            ->patchJson("/api/admin/payments/{$payment->id}/confirm")
            ->assertOk()
            ->assertJsonPath('status', 'paid')
            ->assertJsonPath('whatsapp.sent', true);

        $this->assertSame('member', $user->fresh()->role);

        // 7. User can now login as Member using registered email & password!
        auth()->logout();
        $this->postJson('/login', [
            'email' => 'ayu@example.test',
            'password' => 'rahasia123',
        ])->assertOk()
            ->assertJsonPath('role', 'member')
            ->assertJsonPath('is_member', true)
            ->assertJsonPath('redirect', '/jadwal-kelas');
    }

    public function test_rejected_applicant_receives_fonnte_wa_and_stays_free_user_unable_to_login_as_member(): void
    {
        config(['services.fonnte.token' => 'test-fonnte-token']);
        Http::fake([
            'https://api.fonnte.com/send' => Http::response(['status' => true], 200),
        ]);

        $admin = User::factory()->create(['role' => 'admin']);
        $program = Program::create([
            'title' => 'Runway Class',
            'category' => 'Runway',
            'duration' => '6 Minggu',
            'price' => 2000000,
            'quota' => 15,
            'status' => 'Aktif',
        ]);

        $this->postJson('/register', [
            'name' => 'Budi Ditolak',
            'age' => 22,
            'height_cm' => 175,
            'weight_kg' => 68,
            'gender' => 'Laki-laki',
            'program_id' => $program->id,
            'phone' => '085211223344',
            'email' => 'budi@example.test',
            'password' => 'rahasia123',
            'password_confirmation' => 'rahasia123',
        ])->assertCreated();

        $user = User::where('email', 'budi@example.test')->firstOrFail();
        $participant = $user->participant()->firstOrFail();

        $this->actingAs($admin)
            ->patchJson("/api/admin/students/{$participant->id}/reject", [
                'reason' => 'Kuota batch saat ini sudah penuh.',
            ])
            ->assertOk()
            ->assertJsonPath('whatsapp.sent', true);

        $this->assertSame('rejected', $participant->fresh()->approval_status);
        $this->assertSame('peserta', $user->fresh()->role);

        Http::assertSent(function ($request) {
            return $request['target'] === '6285211223344'
                && str_contains($request['message'], 'BELUM DAPAT DISETUJUI')
                && str_contains($request['message'], 'Free User');
        });

        auth()->logout();
        $this->postJson('/login', [
            'email' => 'budi@example.test',
            'password' => 'rahasia123',
        ])->assertStatus(403)->assertJsonPath('status_code', 'rejected');
        $this->assertGuest();
    }
}
