<?php

namespace App\Http\Controllers;

use App\Models\PortalRecord;
use App\Services\GeminiService;
use Database\Seeders\ChatbotKnowledgeSeeder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminChatbotKnowledgeController extends Controller
{
    public const RECORD_TYPE = 'chatbot_knowledge';

    public const CATEGORIES = [
        'Program & Kelas',
        'Pendaftaran & Biaya',
        'Jadwal & Studio',
        'Talenta & Booking',
        'Event & Pageant',
        'Profil & Agensi',
        'FAQ Umum',
        'Lainnya',
    ];

    public const EMOTIONS = [
        'happy',
        'thinking',
        'surprised',
        'idle',
        'sad',
    ];

    public function __construct(
        private readonly GeminiService $geminiService,
    ) {}

    /**
     * List all custom chatbot knowledge entries & system summary.
     */
    public function index(): JsonResponse
    {
        $records = PortalRecord::query()
            ->where('type', self::RECORD_TYPE)
            ->latest()
            ->get();

        $items = $records
            ->map(fn (PortalRecord $record) => $this->formatRecord($record))
            ->sort(function (array $a, array $b) {
                if ($b['priority'] !== $a['priority']) {
                    return $b['priority'] <=> $a['priority'];
                }
                return $b['id'] <=> $a['id'];
            })
            ->values();

        return response()->json([
            'items' => $items,
            'meta' => [
                'total' => $items->count(),
                'active' => $items->where('status', 'Aktif')->count(),
                'draft' => $items->where('status', '!=', 'Aktif')->count(),
                'categories' => self::CATEGORIES,
                'emotions' => self::EMOTIONS,
                'model' => config('services.gemini.model', 'gemini-2.5-flash'),
                'has_api_key' => ! empty(config('services.gemini.api_key') ?: env('GEMINI_API_KEY')),
            ],
        ]);
    }

    /**
     * Create a new chatbot knowledge item.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $this->validatePayload($request);

        $record = PortalRecord::create([
            'type' => self::RECORD_TYPE,
            'status' => $validated['status'],
            'data' => $validated['data'],
        ]);

        $this->geminiService->clearKnowledgeCache();

        return response()->json($this->formatRecord($record), 201);
    }

    /**
     * Update an existing chatbot knowledge item.
     */
    public function update(Request $request, PortalRecord $knowledge): JsonResponse
    {
        abort_unless($knowledge->type === self::RECORD_TYPE, 404);

        $validated = $this->validatePayload($request, $knowledge);

        $knowledge->update([
            'status' => $validated['status'],
            'data' => $validated['data'],
        ]);

        $this->geminiService->clearKnowledgeCache();

        return response()->json($this->formatRecord($knowledge->refresh()));
    }

    /**
     * Quick toggle between Aktif and Draft status.
     */
    public function toggleStatus(PortalRecord $knowledge): JsonResponse
    {
        abort_unless($knowledge->type === self::RECORD_TYPE, 404);

        $newStatus = $knowledge->status === 'Aktif' ? 'Draft' : 'Aktif';
        $knowledge->update(['status' => $newStatus]);

        $this->geminiService->clearKnowledgeCache();

        return response()->json($this->formatRecord($knowledge->refresh()));
    }

    /**
     * Delete a chatbot knowledge item.
     */
    public function destroy(PortalRecord $knowledge): JsonResponse
    {
        abort_unless($knowledge->type === self::RECORD_TYPE, 404);

        $knowledge->delete();
        $this->geminiService->clearKnowledgeCache();

        return response()->json([
            'message' => 'Item knowledge chatbot berhasil dihapus.',
        ]);
    }

    /**
     * Populate starter knowledge templates without overwriting existing entries.
     */
    public function seedDefaults(): JsonResponse
    {
        $existingTitles = PortalRecord::query()
            ->where('type', self::RECORD_TYPE)
            ->get()
            ->map(fn (PortalRecord $r) => mb_strtolower(trim((string) ($r->data['title'] ?? ''))))
            ->filter()
            ->all();

        $added = 0;
        foreach (ChatbotKnowledgeSeeder::defaultItems() as $item) {
            $normTitle = mb_strtolower(trim($item['title']));
            if (! in_array($normTitle, $existingTitles, true)) {
                PortalRecord::create([
                    'type' => self::RECORD_TYPE,
                    'status' => 'Aktif',
                    'data' => $item,
                ]);
                $existingTitles[] = $normTitle;
                $added++;
            }
        }

        $this->geminiService->clearKnowledgeCache();

        return response()->json([
            'added' => $added,
            'message' => $added > 0
                ? "{$added} template knowledge awal berhasil ditambahkan!"
                : 'Seluruh template knowledge awal sudah tersedia.',
        ]);
    }

    /**
     * Test how the AI Chatbot responds right from the Admin Knowledge panel.
     */
    public function testChat(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'message' => ['required', 'string', 'max:1000'],
        ]);

        $message = trim($validated['message']);
        if ($message === '') {
            return response()->json([
                'message' => 'Pertanyaan uji coba tidak boleh kosong.',
            ], 422);
        }

        $convId = 'admin-sim-' . ($request->user()?->id ?? 'guest');
        $this->geminiService->resetConversation($convId);

        $result = $this->geminiService->chat($message, $convId, '/');

        return response()->json([
            'success' => true,
            'reply' => $result['reply'],
            'emotion' => $result['emotion'],
            'provider' => $result['provider'] ?? 'local_fallback',
            'matched_knowledge' => $result['matched_knowledge'] ?? null,
        ]);
    }

    /**
     * Validate and normalize incoming knowledge payload.
     */
    private function validatePayload(Request $request, ?PortalRecord $existing = null): array
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:200'],
            'category' => ['required', 'string', 'max:100'],
            'keywords' => ['nullable'],
            'content' => ['required', 'string', 'max:3000'],
            'emotion' => ['nullable', 'string', 'in:' . implode(',', self::EMOTIONS)],
            'priority' => ['nullable', 'integer', 'min:1', 'max:10'],
            'status' => ['nullable', 'string', 'in:Aktif,Draft'],
        ], [
            'title.required' => 'Judul topik atau pertanyaan wajib diisi.',
            'category.required' => 'Kategori knowledge wajib dipilih.',
            'content.required' => 'Isi jawaban / materi knowledge wajib diisi.',
        ]);

        $rawKeywords = $validated['keywords'] ?? [];
        if (is_string($rawKeywords)) {
            $rawKeywords = preg_split('/[,;\n]+/', $rawKeywords) ?: [];
        }

        $keywords = [];
        if (is_array($rawKeywords)) {
            foreach ($rawKeywords as $kw) {
                if (is_scalar($kw)) {
                    $clean = mb_strtolower(trim((string) $kw));
                    if ($clean !== '' && mb_strlen($clean) <= 80 && ! in_array($clean, $keywords, true)) {
                        $keywords[] = $clean;
                    }
                }
            }
        }
        $keywords = array_slice($keywords, 0, 25);

        $status = $validated['status'] ?? ($existing?->status ?? 'Aktif');

        return [
            'status' => $status,
            'data' => [
                'title' => trim($validated['title']),
                'category' => trim($validated['category']),
                'keywords' => $keywords,
                'content' => trim($validated['content']),
                'emotion' => $validated['emotion'] ?? ($existing?->data['emotion'] ?? 'happy'),
                'priority' => (int) ($validated['priority'] ?? ($existing?->data['priority'] ?? 5)),
            ],
        ];
    }

    /**
     * Format a PortalRecord into a clean frontend-ready array.
     */
    private function formatRecord(PortalRecord $record): array
    {
        $data = $record->data ?? [];
        $rawKeywords = $data['keywords'] ?? [];
        if (is_string($rawKeywords)) {
            $rawKeywords = array_values(array_filter(array_map('trim', explode(',', $rawKeywords))));
        }

        return [
            'id' => $record->id,
            'title' => (string) ($data['title'] ?? ''),
            'category' => (string) ($data['category'] ?? 'FAQ Umum'),
            'keywords' => is_array($rawKeywords) ? array_values($rawKeywords) : [],
            'content' => (string) ($data['content'] ?? ''),
            'emotion' => (string) ($data['emotion'] ?? 'happy'),
            'priority' => (int) ($data['priority'] ?? 5),
            'status' => (string) ($record->status ?: 'Aktif'),
            'updated_at' => $record->updated_at?->toIso8601String(),
            'updated_human' => $record->updated_at?->format('d M Y, H:i') ?? '-',
        ];
    }
}
