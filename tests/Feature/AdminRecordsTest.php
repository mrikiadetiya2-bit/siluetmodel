<?php

namespace Tests\Feature;

use App\Models\PortalRecord;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

class AdminRecordsTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->create(['role' => 'admin']);
    }

    public function test_testimonial_routes_and_backend_are_removed(): void
    {
        $this->get('/')->assertStatus(200);

        $this->actingAs($this->admin)
            ->get('/admin/testimoni')
            ->assertStatus(404);

        $this->actingAs($this->admin)
            ->getJson('/api/admin/records/testimonial')
            ->assertStatus(404);

        $this->actingAs($this->admin)
            ->postJson('/api/admin/records/testimonial', [
                'status' => 'Aktif',
                'data' => ['name' => 'Nadia Putri', 'quote' => 'Test'],
            ])
            ->assertStatus(404);

        $this->getJson('/api/public/records/testimonial')
            ->assertStatus(404);
    }

    public function test_public_can_submit_contact_and_booking(): void
    {
        // Public contact submit
        $contactRes = $this->postJson('/api/public/records/contact', [
            'data' => [
                'name' => 'Calon Siswa',
                'email' => 'calon@example.com',
                'phone' => '081234567890',
                'message' => 'Info pendaftaran',
            ],
        ]);
        $contactRes->assertStatus(201);
        $this->assertDatabaseHas('portal_records', ['type' => 'contact']);

        // Public booking submit
        $bookingRes = $this->postJson('/api/public/records/booking', [
            'data' => [
                'clientName' => 'Brand Fashion',
                'email' => 'brand@example.com',
                'talentName' => 'Aura Clarissa',
                'division' => 'Women',
            ],
        ]);
        $bookingRes->assertStatus(201);
        $this->assertDatabaseHas('portal_records', ['type' => 'booking']);
    }

    public function test_admin_can_save_settings(): void
    {
        $res = $this->actingAs($this->admin)->putJson('/api/admin/settings', [
            'data' => [
                'name' => 'Siluet Model Tala Academy',
                'email' => 'info@siluetmodel.com',
                'phone' => '+62 21 555-0199',
            ],
        ]);
        $res->assertStatus(200);
        $this->assertDatabaseHas('portal_records', ['type' => 'settings']);
    }

    public function test_admin_can_upload_gallery_photo_for_public_audience(): void
    {
        Storage::fake('public');
        $admin = User::factory()->create(['role' => 'admin']);

        // Uploading more than 1 photo should fail validation
        $invalid = $this->actingAs($admin)->post('/api/admin/records/gallery', [
            'status' => 'Aktif',
            'data' => ['title' => 'Runway Invalid', 'category' => 'Fashion Show', 'audience' => 'Man'],
            'images' => [
                UploadedFile::fake()->create('runway-1.jpg', 100, 'image/jpeg'),
                UploadedFile::fake()->create('runway-2.jpg', 100, 'image/jpeg'),
            ],
        ], ['Accept' => 'application/json']);
        $invalid->assertStatus(422);

        $response = $this->actingAs($admin)->post('/api/admin/records/gallery', [
            'status' => 'Aktif',
            'data' => ['title' => 'Runway Man', 'category' => 'Fashion Show', 'audience' => 'Man', 'age' => '24', 'height' => '186 cm', 'campaigns' => ['Runway', 'Editorial']],
            'image' => UploadedFile::fake()->create('runway-1.jpg', 100, 'image/jpeg'),
        ], ['Accept' => 'application/json']);

        $response->assertCreated()->assertJsonPath('data.audience', 'Man');
        $response->assertJsonCount(1, 'data.images')->assertJsonPath('data.height', '186 cm');
        $response->assertJsonPath('data.age', '24');
        $response->assertJsonPath('data.campaigns.0', 'Runway');
        $this->assertArrayNotHasKey('date', $response->json('data'));
        $this->assertNotEmpty($response->json('data.image'));
        $this->assertDatabaseHas('portal_records', ['type' => 'gallery', 'status' => 'Aktif']);

        $this->getJson('/api/public/records/gallery')->assertOk()->assertJsonFragment(['audience' => 'Man']);
    }
}
