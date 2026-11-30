<?php

namespace Database\Seeders;

use App\Models\PortalRecord;
use Illuminate\Database\Seeder;

class ChatbotKnowledgeSeeder extends Seeder
{
    /**
     * Default curated public knowledge entries for Siluet Model Tala AI Chatbot.
     */
    public static function defaultItems(): array
    {
        return [
            [
                'title' => 'Jadwal Latihan Reguler Studio',
                'category' => 'Jadwal & Studio',
                'keywords' => ['jadwal latihan', 'hari latihan', 'jam buka', 'kapan latihan', 'sabtu', 'minggu', 'weekend'],
                'content' => 'Jadwal latihan reguler di Studio Siluet Model Tala dilaksanakan setiap akhir pekan (Sabtu & Minggu) pukul 09.00 – 16.00 WITA yang terbagi sesuai kelompok usia (Kids, Teens, dan Dewasa), sehingga tidak mengganggu jadwal sekolah maupun kuliah peserta! 📅✨',
                'emotion' => 'happy',
                'priority' => 8,
            ],
            [
                'title' => 'Kelas Privat (1-on-1 Exclusive Coaching)',
                'category' => 'Program & Kelas',
                'keywords' => ['kelas privat', 'private class', 'les privat', '1 on 1', 'eksklusif', 'intensif pribadi'],
                'content' => 'Selain kelas reguler, Siluet Model Tala membuka Kelas Privat (1-on-1 Exclusive Coaching) bersama mentor senior! Cocok untuk persiapan cepat ajang pageant (Nanang Galuh / Putera Puteri Daerah), audisi agensi nasional, maupun perbaikan postur intensif dengan jadwal fleksibel sesuai kesepakatan. 👑👠',
                'emotion' => 'thinking',
                'priority' => 9,
            ],
            [
                'title' => 'Sertifikat Kelulusan & Portofolio Photoshoot',
                'category' => 'Pendaftaran & Biaya',
                'keywords' => ['sertifikat', 'ijazah', 'kelulusan', 'portofolio', 'compcard', 'composite card', 'photoshoot akhir'],
                'content' => 'Setiap peserta yang menyelesaikan program pelatihan di Siluet Model Tala akan mendapatkan Sertifikat Kelulusan Resmi, sesi evaluasi catwalk akhir (Runway Showcase), serta file foto Portofolio / Compcard profesional di studio untuk keperluan casting model! 🎓📸',
                'emotion' => 'happy',
                'priority' => 8,
            ],
            [
                'title' => 'Prosedur Booking Model & Kerja Sama Brand',
                'category' => 'Talenta & Booking',
                'keywords' => ['prosedur booking', 'cara sewa model', 'endorse', 'kerjasama brand', 'katalog model', 'fashion show brand', 'rate card'],
                'content' => 'Brand fashion, UMKM Sasirangan, instansi pemerintah, maupun event organizer dapat melakukan booking talenta model Siluet Model Tala (Women, Men, Kids) untuk fashion show, photoshoot katalog, TVC, maupun usher acara resmi melalui halaman Kontak di website atau WhatsApp resmi +62 823-3498-4149 untuk konsultasi kebutuhan & rate card. 🤝✨',
                'emotion' => 'happy',
                'priority' => 7,
            ],
            [
                'title' => 'Persiapan Kompetisi Nanang Galuh & Pageant Daerah',
                'category' => 'Event & Pageant',
                'keywords' => ['nanang galuh', 'pageant', 'duta wisata', 'putera puteri', 'lomba modeling', 'karantina', 'public speaking pageant'],
                'content' => 'Siluet Model Tala memiliki program unggulan Pageant Camp yang membekali calon peserta Nanang Galuh, Putera Puteri Pariwisata, dan Duta Kebudayaan dengan materi Q&A (speech), deep interview, advokasi budaya Kalimantan Selatan, table manner, serta stage presence! 🌟🦌',
                'emotion' => 'surprised',
                'priority' => 8,
            ],
        ];
    }

    public function run(): void
    {
        $existingTitles = PortalRecord::query()
            ->where('type', 'chatbot_knowledge')
            ->get()
            ->map(fn (PortalRecord $r) => mb_strtolower(trim((string) ($r->data['title'] ?? ''))))
            ->filter()
            ->all();

        foreach (self::defaultItems() as $item) {
            $normTitle = mb_strtolower(trim($item['title']));
            if (! in_array($normTitle, $existingTitles, true)) {
                PortalRecord::create([
                    'type' => 'chatbot_knowledge',
                    'status' => 'Aktif',
                    'data' => $item,
                ]);
                $existingTitles[] = $normTitle;
            }
        }
    }
}
