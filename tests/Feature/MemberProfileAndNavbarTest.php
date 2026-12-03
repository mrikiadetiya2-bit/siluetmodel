<?php

namespace Tests\Feature;

use App\Models\Participant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class MemberProfileAndNavbarTest extends TestCase
{
    use RefreshDatabase;

    public function test_navbar_hides_about_and_contact_and_shows_profile_when_member_is_logged_in(): void
    {
        // Guest sees About Us and Contact, does NOT see /profil or /jadwal-kelas
        $this->get('/')
            ->assertOk()
            ->assertSee('/about')
            ->assertSee('/contact')
            ->assertDontSee('/profil')
            ->assertDontSee('/jadwal-kelas');

        // Approved Member sees Jadwal Kelas & Profil, and navbar hides About Us & Contact
        $member = User::factory()->create(['role' => 'member', 'name' => 'Rani Member']);
        Participant::create([
            'user_id' => $member->id,
            'phone' => '081234567890',
            'approval_status' => 'approved',
        ]);

        $response = $this->actingAs($member)->get('/')->assertOk();
        $html = $response->getContent();

        // Extract <header id="main-navbar">...</header> to verify navbar specifically (footer still has links)
        $this->assertMatchesRegularExpression('/<header id="main-navbar"[\s\S]*?<\/header>/', $html);
        preg_match('/<header id="main-navbar"[\s\S]*?<\/header>/', $html, $matches);
        $navbarHtml = $matches[0] ?? '';

        $this->assertStringContainsString('/jadwal-kelas', $navbarHtml);
        $this->assertStringContainsString('/profil', $navbarHtml);
        $this->assertStringContainsString('Portal Member', $navbarHtml);
        $this->assertStringNotContainsString('About Us', $navbarHtml);
        $this->assertStringNotContainsString('Contact', $navbarHtml);
        // Desktop & mobile <nav> pill lists do not duplicate /profil; it lives on the Portal Member button
        preg_match('/<nav[\s\S]*?<\/nav>/', $navbarHtml, $navMatch);
        $this->assertStringNotContainsString('/profil', $navMatch[0] ?? '');
    }

    public function test_member_can_update_profile_phone_email_and_avatar_photo(): void
    {
        Storage::fake('public');
        $member = User::factory()->create([
            'role' => 'member',
            'name' => 'Sari Lama',
            'email' => 'sari.lama@example.test',
        ]);
        Participant::create([
            'user_id' => $member->id,
            'phone' => '08111111111',
            'age' => 20,
            'height_cm' => 170,
            'weight_kg' => 54,
            'gender' => 'Perempuan',
            'approval_status' => 'approved',
        ]);

        $this->actingAs($member)->get('/profil')->assertOk()->assertSee('MemberProfile');

        // Upload avatar + update phone & email
        $res = $this->actingAs($member)->post('/api/profile', [
            'name' => 'Sari Baru',
            'email' => 'sari.baru@example.test',
            'phone' => '089988776655',
            'age' => 21,
            'height_cm' => 171,
            'weight_kg' => 55,
            'gender' => 'Perempuan',
            'avatar' => UploadedFile::fake()->createWithContent('avatar.jpg', "\xFF\xD8\xFF\xD9"),
        ], ['Accept' => 'application/json']);

        $res->assertOk()
            ->assertJsonPath('user.name', 'Sari Baru')
            ->assertJsonPath('user.email', 'sari.baru@example.test')
            ->assertJsonPath('participant.phone', '089988776655');

        $member->refresh();
        $this->assertNotNull($member->avatar_path);
        Storage::disk('public')->assertExists($member->avatar_path);
        $firstAvatarPath = $member->avatar_path;

        // Replace avatar -> old file deleted, new file saved
        $res2 = $this->actingAs($member)->post('/api/profile', [
            'name' => 'Sari Baru',
            'email' => 'sari.baru@example.test',
            'phone' => '089988776655',
            'avatar' => UploadedFile::fake()->createWithContent('avatar2.png', "\x89PNG\r\n\x1a\n"),
        ], ['Accept' => 'application/json'])->assertOk();

        $secondAvatarPath = $member->fresh()->avatar_path;
        $this->assertNotSame($firstAvatarPath, $secondAvatarPath);
        Storage::disk('public')->assertMissing($firstAvatarPath);
        Storage::disk('public')->assertExists($secondAvatarPath);
    }

    public function test_member_can_reset_password_via_fonnte_otp_when_forgot_password(): void
    {
        config(['services.fonnte.token' => 'test-fonnte-token']);
        $capturedOtp = null;

        Http::fake(function ($request) use (&$capturedOtp) {
            $msg = $request['message'] ?? '';
            if (preg_match('/Kode OTP:\s*\*(\d{6})\*/', $msg, $m)) {
                $capturedOtp = $m[1];
            }
            return Http::response(['status' => true], 200);
        });

        $member = User::factory()->create([
            'role' => 'member',
            'name' => 'Dina Lupa PW',
            'email' => 'dina@example.test',
            'password' => bcrypt('passwordLama123'),
        ]);
        Participant::create([
            'user_id' => $member->id,
            'phone' => '081255556666',
            'approval_status' => 'approved',
        ]);

        // 1. Guest Forgot Password via Login Page (using phone or email)
        $this->postJson('/api/forgot-password/request', [
            'identifier' => '081255556666',
        ])->assertOk()->assertJsonPath('whatsapp.sent', true);

        $this->assertNotNull($capturedOtp);

        $this->postJson('/api/forgot-password/reset', [
            'identifier' => 'dina@example.test',
            'otp' => $capturedOtp,
            'password' => 'PasswordBaru456',
            'password_confirmation' => 'PasswordBaru456',
        ])->assertOk();

        $this->assertTrue(Hash::check('PasswordBaru456', $member->fresh()->password));

        // 2. Authenticated Member Forgot Old Password inside /profil -> OTP flow
        $capturedOtp = null;
        $this->actingAs($member)->postJson('/api/profile/password/send-otp')->assertOk();
        $this->assertNotNull($capturedOtp);

        $this->actingAs($member)->postJson('/api/profile/password', [
            'mode' => 'otp',
            'otp' => $capturedOtp,
            'password' => 'PasswordSuperBaru789',
            'password_confirmation' => 'PasswordSuperBaru789',
        ])->assertOk();

        $this->assertTrue(Hash::check('PasswordSuperBaru789', $member->fresh()->password));
    }
}
