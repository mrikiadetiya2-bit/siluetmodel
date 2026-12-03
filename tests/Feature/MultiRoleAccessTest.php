<?php

namespace Tests\Feature;

use App\Models\ClassSchedule;
use App\Models\Enrollment;
use App\Models\Mentor;
use App\Models\Participant;
use App\Models\Payment;
use App\Models\Program;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Tests\TestCase;

class MultiRoleAccessTest extends TestCase
{
    use RefreshDatabase;

    public function test_separated_login_portals_enforce_role_isolation(): void
    {
        $admin = User::factory()->create(['email' => 'admin@test.com', 'password' => bcrypt('password123'), 'role' => 'admin']);
        $mentor = User::factory()->create(['email' => 'mentor@test.com', 'password' => bcrypt('password123'), 'role' => 'mentor']);
        $member = User::factory()->create(['email' => 'member@test.com', 'password' => bcrypt('password123'), 'role' => 'member']);

        // Hidden login pages render for guests at /admin and /mentor
        $this->get('/admin')->assertOk()->assertSee('portalType');
        $this->get('/mentor')->assertOk()->assertSee('portalType');

        // Member cannot login via /admin/login or /mentor/login
        $this->postJson('/admin/login', ['email' => $member->email, 'password' => 'password123'])->assertStatus(403);
        $this->postJson('/mentor/login', ['email' => $member->email, 'password' => 'password123'])->assertStatus(403);

        // Mentor cannot login via /login or /admin/login, only /mentor/login
        $this->postJson('/login', ['email' => $mentor->email, 'password' => 'password123'])->assertStatus(403);
        $this->postJson('/admin/login', ['email' => $mentor->email, 'password' => 'password123'])->assertStatus(403);
        $this->postJson('/mentor/login', ['email' => $mentor->email, 'password' => 'password123'])
            ->assertOk()
            ->assertJsonPath('role', 'mentor')
            ->assertJsonPath('redirect', '/mentor/program');
        auth()->logout();

        // Admin cannot login via /login or /mentor/login, only /admin/login
        $this->postJson('/login', ['email' => $admin->email, 'password' => 'password123'])->assertStatus(403);
        $this->postJson('/mentor/login', ['email' => $admin->email, 'password' => 'password123'])->assertStatus(403);
        $this->postJson('/admin/login', ['email' => $admin->email, 'password' => 'password123'])
            ->assertOk()
            ->assertJsonPath('role', 'admin');
    }

    public function test_user_becomes_member_after_register_pay_and_admin_approval_and_sees_schedule_in_navbar(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $mentorModel = Mentor::create(['name' => 'Coach Victoria', 'active' => true]);
        $program = Program::create([
            'title' => 'Regular Runway Class',
            'category' => 'Runway & Catwalk',
            'duration' => '8 Minggu',
            'price' => 2500000,
            'quota' => 20,
            'status' => 'Aktif',
        ]);
        ClassSchedule::create([
            'program_id' => $program->id,
            'mentor_id' => $mentorModel->id,
            'starts_at' => now()->addDays(2),
            'ends_at' => now()->addDays(2)->addHours(2),
            'location' => 'Studio Utama Pelaihari',
            'capacity' => 20,
            'status' => 'scheduled',
        ]);

        // 1. User registers with full biodata -> stays guest, starts as 'peserta' (pending approval)
        $this->postJson('/register', [
            'name' => 'Siti Calon Member',
            'age' => 19,
            'height_cm' => 170,
            'weight_kg' => 54,
            'gender' => 'Perempuan',
            'program_id' => $program->id,
            'email' => 'siti@example.test',
            'phone' => '081234567890',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertCreated();

        $this->assertGuest();
        $user = User::where('email', 'siti@example.test')->firstOrFail();
        $this->assertSame('peserta', $user->role);

        // Before approval & payment: Navbar does NOT show Jadwal Kelas, and /api/member/schedules is forbidden
        $this->actingAs($user)->get('/')->assertOk()->assertDontSee('/jadwal-kelas');
        $this->actingAs($user)->getJson('/api/member/schedules')->assertStatus(403);
        $this->actingAs($user)->get('/jadwal-kelas')->assertRedirect('/portal/dashboard?notice=belum-member');

        // 2. Admin approves registration & payment is confirmed -> User automatically promoted to 'member'!
        $participant = $user->participant()->firstOrFail();
        $approveRes = $this->actingAs($admin)->patchJson("/api/admin/students/{$participant->id}/approve")->assertOk();
        $paymentId = $approveRes->json('participant.enrollments.0.payment.id');

        // Approved but unpaid -> still not member
        $this->assertFalse($user->fresh()->isApprovedMember());

        // 3. Admin confirms payment -> Enrollment becomes 'confirmed' & User automatically promoted to 'member'!
        $this->actingAs($admin)
            ->patchJson("/api/admin/payments/{$paymentId}/confirm")
            ->assertOk();

        $user->refresh();
        $this->assertSame('member', $user->role);
        $this->assertTrue($user->isApprovedMember());

        // 4. Now logged-in Member sees "Jadwal Kelas" in Navbar & can open /jadwal-kelas and /api/member/schedules!
        $this->actingAs($user)->get('/')->assertOk()->assertSee('/jadwal-kelas');
        $this->actingAs($user)->get('/jadwal-kelas')->assertOk()->assertSee('MemberSchedule');
        $this->actingAs($user)->getJson('/api/member/schedules')
            ->assertOk()
            ->assertJsonPath('user.role', 'member')
            ->assertJsonCount(1, 'schedules')
            ->assertJsonPath('schedules.0.location', 'Studio Utama Pelaihari');
    }

    public function test_mentor_can_manage_programs_schedules_and_certificates_and_promote_alumni(): void
    {
        $mentorUser = User::factory()->create(['role' => 'mentor', 'name' => 'Mentor Bintang']);
        $mentorProfile = Mentor::create(['user_id' => $mentorUser->id, 'name' => 'Mentor Bintang', 'active' => true]);

        // Mentor can access Mentor Portal pages
        $this->actingAs($mentorUser)->get('/mentor/program')->assertOk();
        $this->actingAs($mentorUser)->get('/mentor/jadwal')->assertOk();
        $this->actingAs($mentorUser)->get('/mentor/sertifikat')->assertOk();

        // Mentor CANNOT access Admin-only endpoints (e.g., payments, settings, reports)
        $this->actingAs($mentorUser)->getJson('/api/admin/payments')->assertStatus(403);
        $this->actingAs($mentorUser)->putJson('/api/admin/settings', ['data' => ['name' => 'X']])->assertStatus(403);
        $this->actingAs($mentorUser)->get('/admin/dashboard')->assertStatus(403);

        // 1. Mentor creates a Training Program
        $progRes = $this->actingAs($mentorUser)->post('/api/admin/programs', [
            'title' => 'Editorial Masterclass',
            'category' => 'Advanced Modeling',
            'duration' => '6 Minggu',
            'price' => 3000000,
            'quota' => 15,
            'status' => 'Aktif',
            'mentor_id' => $mentorProfile->id,
            'class_day' => 'Sunday',
            'first_class_date' => '2027-02-07',
            'class_start_time' => '10:00',
            'class_end_time' => '12:00',
            'meeting_count' => 2,
            'location' => 'Studio B',
            'image' => UploadedFile::fake()->createWithContent('kelas.jpg', "\xFF\xD8\xFF\xD9"),
        ], ['Accept' => 'application/json'])->assertCreated();

        $programId = $progRes->json('id');

        // 2. Mentor creates an additional Class Schedule
        $this->actingAs($mentorUser)->postJson('/api/admin/schedules', [
            'program_id' => $programId,
            'mentor_id' => $mentorProfile->id,
            'starts_at' => '2027-03-01 13:00:00',
            'ends_at' => '2027-03-01 15:00:00',
            'location' => 'Studio Runway Hall',
            'capacity' => 15,
        ])->assertCreated();

        // 3. Approved Member finishes class & Mentor issues Certificate -> Member becomes 'alumni'!
        $memberUser = User::factory()->create(['role' => 'member', 'email' => 'lulusan@test.com', 'name' => 'Nadia Lulusan']);
        $participant = Participant::create(['user_id' => $memberUser->id, 'phone' => '08111']);
        $enrollment = Enrollment::create([
            'participant_id' => $participant->id,
            'program_id' => $programId,
            'status' => 'confirmed',
        ]);
        Payment::create([
            'enrollment_id' => $enrollment->id,
            'invoice' => 'INV-CERT-01',
            'amount' => 3000000,
            'status' => 'paid',
            'paid_at' => now(),
        ]);

        $this->actingAs($mentorUser)->postJson('/api/certificates', [
            'enrollmentId' => $enrollment->id,
            'grade' => 'Dengan Pujian (Cum Laude)',
            'notes' => 'Postur dan catwalk sangat baik.',
        ])->assertCreated();

        $this->assertSame('alumni', $memberUser->fresh()->role);
        $this->assertSame('completed', $enrollment->fresh()->status);
    }
}
