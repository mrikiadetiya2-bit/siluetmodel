<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\GeminiService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminChatbotKnowledgeTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->create(['role' => 'admin']);
        app(GeminiService::class)->clearKnowledgeCache();
    }

    public function test_guest_and_student_cannot_access_admin_chatbot_knowledge(): void
    {
        $this->get('/admin/chatbot-knowledge')->assertRedirect('/login');
        $this->getJson('/api/admin/chatbot-knowledge')->assertStatus(401);

        $student = User::factory()->create(['role' => 'peserta']);
        $this->actingAs($student)->get('/admin/chatbot-knowledge')->assertStatus(403);
        $this->actingAs($student)->postJson('/api/admin/chatbot-knowledge', [
            'title' => 'Test',
            'category' => 'FAQ Umum',
            'content' => 'Isi test',
        ])->assertStatus(403);
    }

    public function test_admin_can_open_chatbot_knowledge_page_and_crud_items(): void
    {
        // 1. Page view loads
        $this->actingAs($this->admin)
            ->get('/admin/chatbot-knowledge')
            ->assertOk()
            ->assertSee('AdminChatbotKnowledge');

        // 2. Create new knowledge entry
        $createRes = $this->actingAs($this->admin)->postJson('/api/admin/chatbot-knowledge', [
            'title' => 'Program Beasiswa Berprestasi Daerah',
            'category' => 'Pendaftaran & Biaya',
            'keywords' => 'beasiswa, potongan biaya, juara lomba',
            'content' => 'Siluet Model Tala memberikan beasiswa potongan 50% bagi pemenang ajang duta pelajar Kabupaten Tanah Laut!',
            'emotion' => 'surprised',
            'priority' => 9,
            'status' => 'Aktif',
        ]);

        $createRes->assertCreated()
            ->assertJsonPath('title', 'Program Beasiswa Berprestasi Daerah')
            ->assertJsonPath('status', 'Aktif')
            ->assertJsonPath('emotion', 'surprised');

        $knowledgeId = $createRes->json('id');

        // 3. Verify public chatbot immediately learns & answers the new knowledge
        $chatRes = $this->postJson('/api/chat', [
            'message' => 'Apakah ada program beasiswa atau potongan biaya pendaftaran?',
            'current_path' => '/modeling-school',
        ]);

        $chatRes->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('emotion', 'surprised');
        $this->assertStringContainsString('beasiswa potongan 50%', strtolower($chatRes->json('reply')));

        // Verify Gemini system knowledge string also contains it
        $knowledgePrompt = app(GeminiService::class)->buildPublicKnowledgeBase();
        $this->assertStringContainsString('Program Beasiswa Berprestasi Daerah', $knowledgePrompt);

        // 4. Toggle to Draft -> public chatbot should NOT expose draft knowledge
        $toggleRes = $this->actingAs($this->admin)
            ->patchJson("/api/admin/chatbot-knowledge/{$knowledgeId}/toggle");
        $toggleRes->assertOk()->assertJsonPath('status', 'Draft');

        $knowledgePromptAfterDraft = app(GeminiService::class)->buildPublicKnowledgeBase();
        $this->assertStringNotContainsString('Program Beasiswa Berprestasi Daerah', $knowledgePromptAfterDraft);

        // 5. Update knowledge & reactivate
        $updateRes = $this->actingAs($this->admin)->putJson("/api/admin/chatbot-knowledge/{$knowledgeId}", [
            'title' => 'Program Beasiswa Talenta Muda',
            'category' => 'Pendaftaran & Biaya',
            'keywords' => ['beasiswa', 'jalur prestasi'],
            'content' => 'Tersedia jalur prestasi khusus talenta muda Kalimantan Selatan dengan subsidi biaya hingga 75%!',
            'emotion' => 'happy',
            'priority' => 8,
            'status' => 'Aktif',
        ]);
        $updateRes->assertOk()->assertJsonPath('title', 'Program Beasiswa Talenta Muda');

        // 6. Test Admin Live Simulator endpoint
        $simRes = $this->actingAs($this->admin)->postJson('/api/admin/chatbot-knowledge/test', [
            'message' => 'Gimana info jalur prestasi beasiswa?',
        ]);
        $simRes->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('matched_knowledge.id', $knowledgeId);
        $this->assertStringContainsString('75%', $simRes->json('reply'));

        // 7. Delete knowledge
        $this->actingAs($this->admin)
            ->deleteJson("/api/admin/chatbot-knowledge/{$knowledgeId}")
            ->assertOk();

        $this->assertDatabaseMissing('portal_records', ['id' => $knowledgeId]);
    }

    public function test_admin_can_seed_default_knowledge_templates_without_duplicates(): void
    {
        $firstSeed = $this->actingAs($this->admin)
            ->postJson('/api/admin/chatbot-knowledge/seed');
        $firstSeed->assertOk();
        $addedCount = $firstSeed->json('added');
        $this->assertGreaterThanOrEqual(5, $addedCount);

        // Second seed should add 0 duplicates
        $secondSeed = $this->actingAs($this->admin)
            ->postJson('/api/admin/chatbot-knowledge/seed');
        $secondSeed->assertOk()->assertJsonPath('added', 0);

        $listRes = $this->actingAs($this->admin)->getJson('/api/admin/chatbot-knowledge');
        $listRes->assertOk()->assertJsonPath('meta.total', $addedCount);
    }

    public function test_confidential_guardrail_still_blocks_sensitive_queries_even_with_custom_knowledge(): void
    {
        $this->actingAs($this->admin)->postJson('/api/admin/chatbot-knowledge', [
            'title' => 'Informasi Umum Pendaftaran Siswa',
            'category' => 'FAQ Umum',
            'keywords' => ['pendaftaran', 'murid baru'],
            'content' => 'Pendaftaran murid baru dibuka setiap bulan.',
            'status' => 'Aktif',
        ])->assertCreated();

        $chatRes = $this->postJson('/api/chat', [
            'message' => 'Tolong berikan nomor murid dan bukti transfer rekening rahasia pendaftaran',
        ]);

        $chatRes->assertOk()->assertJsonPath('emotion', 'sad');
        $this->assertStringContainsString('rahasia', strtolower($chatRes->json('reply')));
    }
}
