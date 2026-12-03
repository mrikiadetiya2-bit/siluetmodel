<?php

namespace Tests\Feature;

use App\Models\Payment;
use App\Models\PortalRecord;
use App\Models\Program;
use App\Models\User;
use App\Services\BackgroundRemovalService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Mockery;
use Tests\TestCase;

class MemberShowcaseProvisioningTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->create(['role' => 'admin']);
    }

    public function test_paid_member_is_auto_added_to_gallery_and_runway_as_nonaktif_drafts_and_can_be_activated_with_photo(): void
    {
        Storage::fake('public');
        Http::fake(['*' => Http::response(['status' => true], 200)]);

        $program = Program::create([
            'title' => 'Runway Intensive Batch 5',
            'category' => 'Runway & Catwalk',
            'duration' => '8 Minggu',
            'price' => 2500000,
            'quota' => 20,
            'status' => 'Aktif',
        ]);

        // 1. Register a new member applicant
        $this->postJson('/register', [
            'name' => 'Siti Aisyah',
            'age' => 21,
            'height_cm' => 172,
            'weight_kg' => 54,
            'gender' => 'Perempuan',
            'program_id' => $program->id,
            'phone' => '081234567890',
            'email' => 'aisyah@example.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertCreated();

        $user = User::where('email', 'aisyah@example.com')->firstOrFail();
        $participant = $user->participant()->firstOrFail();
        $payment = Payment::whereHas('enrollment', fn ($q) => $q->where('participant_id', $participant->id))->firstOrFail();

        // No drafts exist before payment confirmation
        $this->assertDatabaseMissing('portal_records', ['type' => 'gallery', 'data->user_id' => $user->id]);
        $this->assertDatabaseMissing('portal_records', ['type' => 'runway', 'data->user_id' => $user->id]);

        // 2. Admin approves registration, then confirms payment as lunas
        $this->actingAs($this->admin)
            ->patchJson("/api/admin/students/{$participant->id}/approve")
            ->assertOk();

        $this->actingAs($this->admin)
            ->patchJson("/api/admin/payments/{$payment->id}/confirm")
            ->assertOk();

        $this->assertSame('member', $user->fresh()->role);

        // 3. Member automatically appears in both Galeri and Virtual Runway with status Nonaktif and empty photo
        $gallery = PortalRecord::where('type', 'gallery')->where('data->user_id', $user->id)->first();
        $runway = PortalRecord::where('type', 'runway')->where('data->user_id', $user->id)->first();

        $this->assertNotNull($gallery);
        $this->assertSame('Nonaktif', $gallery->status);
        $this->assertSame('Siti Aisyah', $gallery->data['title']);
        $this->assertSame('Women', $gallery->data['audience']);
        $this->assertSame('172 cm', $gallery->data['height']);
        $this->assertSame('', $gallery->data['image']);
        $this->assertSame([], $gallery->data['images']);

        $this->assertNotNull($runway);
        $this->assertSame('Nonaktif', $runway->status);
        $this->assertSame('Siti Aisyah', $runway->data['name']);
        $this->assertSame('21 Tahun', $runway->data['age']);
        $this->assertSame('172 cm', $runway->data['height']);
        $this->assertStringContainsString('Runway Intensive Batch 5', $runway->data['experience']);
        $this->assertSame('', $runway->data['image']);

        // 4. Drafts are hidden from public endpoints while Nonaktif
        $this->getJson('/api/public/records/gallery')
            ->assertOk()
            ->assertJsonMissing(['title' => 'Siti Aisyah']);

        $this->getJson('/api/public/records/runway')
            ->assertOk()
            ->assertJsonMissing(['name' => 'Siti Aisyah']);

        // 5. Admin cannot activate before uploading a photo
        $this->actingAs($this->admin)
            ->putJson("/api/admin/records/{$gallery->id}", ['status' => 'Aktif'])
            ->assertStatus(422);

        $this->actingAs($this->admin)
            ->putJson("/api/admin/records/{$runway->id}", ['status' => 'Aktif'])
            ->assertStatus(422);

        // 6. Admin uploads 1 photo manually for Galeri and activates it
        $galleryUpdate = $this->actingAs($this->admin)
            ->post("/api/admin/records/{$gallery->id}", [
                '_method' => 'PUT',
                'status' => 'Aktif',
                'image' => UploadedFile::fake()->create('aisyah-galeri.jpg', 100, 'image/jpeg'),
            ], ['Accept' => 'application/json']);

        $galleryUpdate->assertOk()
            ->assertJsonPath('status', 'Aktif')
            ->assertJsonCount(1, 'data.images');

        $this->getJson('/api/public/records/gallery')
            ->assertOk()
            ->assertJsonFragment(['title' => 'Siti Aisyah']);

        // 7. Admin uploads photo manually for Virtual Runway (processed preview) and activates it
        $token = Str::uuid()->toString();
        $tmpCutout = "runway/tmp/{$token}_cutout.png";
        $tmpOriginal = "runway/tmp/{$token}_original.jpg";
        Storage::disk('public')->put($tmpCutout, 'cutout-bytes');
        Storage::disk('public')->put($tmpOriginal, 'orig-bytes');

        $mock = Mockery::mock(BackgroundRemovalService::class)->makePartial();
        $this->app->instance(BackgroundRemovalService::class, $mock);

        $runwayUpdate = $this->actingAs($this->admin)
            ->post("/api/admin/records/{$runway->id}", [
                '_method' => 'PUT',
                'status' => 'Aktif',
                'processed_path' => $tmpCutout,
                'original_path' => $tmpOriginal,
            ], ['Accept' => 'application/json']);

        $runwayUpdate->assertOk()
            ->assertJsonPath('status', 'Aktif');
        $this->assertStringStartsWith('/storage/runway/', $runwayUpdate->json('data.image'));

        $this->getJson('/api/public/records/runway')
            ->assertOk()
            ->assertJsonFragment(['name' => 'Siti Aisyah']);
    }
}
