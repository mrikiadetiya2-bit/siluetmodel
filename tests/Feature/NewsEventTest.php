<?php

namespace Tests\Feature;

use App\Models\PortalRecord;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class NewsEventTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->create(['role' => 'admin']);
    }

    public function test_highlights_redirects_to_news_event_and_navbar_shows_news_event(): void
    {
        $this->get('/highlights')->assertRedirect('/news-event');

        $page = $this->get('/news-event');
        $page->assertOk();
        $page->assertSee('NewsEventShowcase');
        $page->assertSee('News &amp; Event', false);
        $page->assertDontSee('HighlightsGallery');
    }

    public function test_admin_can_crud_news_and_event_and_publish_to_home_and_public_api(): void
    {
        Storage::fake('public');

        $this->actingAs($this->admin)
            ->get('/admin/news-event')
            ->assertOk()
            ->assertSee('AdminNewsEvent');

        // 1. Create active News & Event with image
        $createRes = $this->actingAs($this->admin)->post('/api/admin/records/news', [
            'status' => 'Aktif',
            'image' => UploadedFile::fake()->create('event-banner.jpg', 100, 'image/jpeg'),
            'data' => [
                'title' => 'Grand Audition Siluet 2026',
                'category' => 'Event',
                'event_date' => '25 Desember 2026',
                'location' => 'Pelaihari',
                'summary' => 'Audisi terbuka untuk calon model baru.',
                'content' => 'Detail lengkap audisi model Siluet Model Tala tahun 2026.',
            ],
        ], ['Accept' => 'application/json']);

        $createRes->assertCreated()
            ->assertJsonPath('data.title', 'Grand Audition Siluet 2026')
            ->assertJsonPath('data.category', 'Event')
            ->assertJsonPath('status', 'Aktif');

        $recordId = $createRes->json('id');
        $imagePath = $createRes->json('data.image');
        $this->assertStringStartsWith('/storage/news/', $imagePath);
        Storage::disk('public')->assertExists(substr($imagePath, strlen('/storage/')));

        // 2. Create a Nonaktif draft that should NOT appear publicly
        $this->actingAs($this->admin)->post('/api/admin/records/news', [
            'status' => 'Nonaktif',
            'data' => [
                'title' => 'Draft Berita Rahasia',
                'category' => 'News',
                'content' => 'Belum siap tayang.',
            ],
        ], ['Accept' => 'application/json'])->assertCreated();

        // 3. Public API & homepage show only Aktif item
        $this->getJson('/api/public/records/news')
            ->assertOk()
            ->assertJsonFragment(['title' => 'Grand Audition Siluet 2026'])
            ->assertJsonMissing(['title' => 'Draft Berita Rahasia']);

        $homeRes = $this->get('/');
        $homeRes->assertOk()
            ->assertSee('Grand Audition Siluet 2026')
            ->assertDontSee('Draft Berita Rahasia');

        // 4. Update & replace photo
        $updateRes = $this->actingAs($this->admin)->post("/api/admin/records/{$recordId}", [
            '_method' => 'PUT',
            'status' => 'Aktif',
            'image' => UploadedFile::fake()->create('event-banner-v2.jpg', 120, 'image/jpeg'),
            'data' => [
                'title' => 'Grand Audition Siluet 2026 Updated',
            ],
        ], ['Accept' => 'application/json']);

        $updateRes->assertOk()->assertJsonPath('data.title', 'Grand Audition Siluet 2026 Updated');
        $newImagePath = $updateRes->json('data.image');
        Storage::disk('public')->assertMissing(substr($imagePath, strlen('/storage/')));
        Storage::disk('public')->assertExists(substr($newImagePath, strlen('/storage/')));

        // 5. Delete cleans up image
        $this->actingAs($this->admin)->deleteJson("/api/admin/records/{$recordId}")->assertOk();
        $this->assertDatabaseMissing('portal_records', ['id' => $recordId]);
        Storage::disk('public')->assertMissing(substr($newImagePath, strlen('/storage/')));
    }
}
