<?php

namespace Database\Seeders;

use App\Models\Attendance;
use App\Models\ClassSchedule;
use App\Models\Enrollment;
use App\Models\Mentor;
use App\Models\Participant;
use App\Models\Payment;
use App\Models\PortalRecord;
use App\Models\Program;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        // 1. Admin Account
        $email = env('ADMIN_EMAIL', 'admin@siluetmodel.com');
        $password = env('ADMIN_PASSWORD', 'admin123_');
        $name = env('ADMIN_NAME', 'Administrator');

        $admin = User::firstOrCreate(
            ['email' => $email],
            [
                'name' => $name,
                'password' => Hash::make($password),
                'role' => 'admin',
            ]
        );
        if ($admin->role !== 'admin') {
            $admin->update(['role' => 'admin']);
        }
        $this->command?->info("Admin account: {$admin->email}");

        // 2. Settings Record
        PortalRecord::updateOrCreate(
            ['type' => 'settings'],
            [
                'status' => 'Aktif',
                'data' => [
                    'name' => 'Siluet Model Tala Academy',
                    'tagline' => 'Shape Your Presence, Own the Runway',
                    'email' => 'info@siluetmodeltala.com',
                    'phone' => '+62 21 555-0199',
                    'whatsapp' => '+62 812-3456-7890',
                    'address' => 'Jl. Senopati Fashion District No. 88, Kebayoran Baru, Jakarta Selatan',
                    'bcaAccount' => '8830-1928-33 (a.n. PT Siluet Model Tala)',
                    'mandiriAccount' => '137-00-9821-445 (a.n. PT Siluet Model Tala)',
                ],
            ]
        );

        // 3. Mentors
        $mentorData = [
            [
                'name' => 'Victoria Sandra',
                'title' => 'Head of Runway Choreography',
                'bio' => 'Mantan model internasional yang telah mengarahkan lebih dari 80 peragaan busana besar di Jakarta, Singapore, dan Milan. Terkenal dengan metode pelatihannya yang presisi dan membangun karakter panggung yang tak terlupakan.',
                'specialties' => ['Catwalk Rhythm', 'Haute Couture Posture', 'Stage Confidence'],
                'photo_path' => 'images/site/card_runway.png',
                'active' => true,
            ],
            [
                'name' => 'Bintang Daniswara',
                'title' => 'Editorial Posing & Creative Director',
                'bio' => 'Fotografer & Creative Director kenamaan yang karyanya menghiasi sampul majalah Elle, Harper’s Bazaar, dan Marie Claire. Membimbing murid memahami psikologi kamera dan visual angle.',
                'specialties' => ['High Fashion Angles', 'Micro-Expression', 'Studio Lighting Interaction'],
                'photo_path' => 'images/site/card_basic.png',
                'active' => true,
            ],
            [
                'name' => 'Rachel Wijaya',
                'title' => 'Commercial Acting & Talent Branding',
                'bio' => 'Bintang iklan lebih dari 100 produk nasional dan pelatih akting komersial. Membantu model mengasah vokal, kontak mata, dan daya tarik natural yang sangat dicari sutradara iklan.',
                'specialties' => ['TV Commercial Screen Test', 'Monologue', 'Digital Personal Branding'],
                'photo_path' => 'images/site/card_commercial.png',
                'active' => true,
            ],
            [
                'name' => 'Hendra Setiadi',
                'title' => 'Talent Scout & Career Strategist',
                'bio' => 'Pemandu bakat senior yang memiliki jaringan luas dengan agensi model papan atas di Tokyo, Seoul, dan Paris. Mempersiapkan mental dan negosiasi kontrak murid Siluet Tala.',
                'specialties' => ['Agency Contracts', 'Portfolio Packaging', 'Global Career Placement'],
                'photo_path' => 'images/site/card_advanced.png',
                'active' => true,
            ],
        ];

        foreach ($mentorData as $idx => $m) {
            $slugEmail = strtolower(explode(' ', $m['name'])[0]) . '@siluetmodeltala.com';
            $mentorUser = User::firstOrCreate(
                ['email' => $slugEmail],
                [
                    'name' => $m['name'],
                    'password' => Hash::make(env('MENTOR_PASSWORD', 'mentor123_')),
                    'role' => 'mentor',
                ]
            );
            if ($mentorUser->role !== 'mentor') {
                $mentorUser->forceFill(['role' => 'mentor'])->save();
            }
            $mentor = Mentor::firstOrCreate(['name' => $m['name']], array_merge($m, ['user_id' => $mentorUser->id]));
            if (! $mentor->user_id) {
                $mentor->update(['user_id' => $mentorUser->id]);
            }
        }

        // 4. Gallery Records
        $galleryItems = [
            [
                'title' => 'Jakarta Fashion Week 2025 Opening Gala',
                'category' => 'Fashion Show',
                'designer' => 'Sebastian Gunawan Couture',
                'image' => '/images/site/card_runway.png',
                'description' => 'Penampilan runway haute couture alumni Siluet Model Tala di Jakarta Fashion Week.',
            ],
            [
                'title' => 'Harper’s Bazaar Indonesia Editorial Cover',
                'category' => 'Photoshoot Studio',
                'designer' => 'Biyan Wanaatmadja',
                'image' => '/images/site/card_basic.png',
                'description' => 'Sesi pemotretan editorial sampul majalah bersama fotografer mode senior.',
            ],
            [
                'title' => 'Masterclass Posing & Micro-Expression',
                'category' => 'Masterclass',
                'designer' => 'Siluet Model Tala Academy',
                'image' => '/images/site/card_advanced.png',
                'description' => 'Workshop intensif ekspresi mikro kamera studio bersama mentor internasional.',
            ],
            [
                'title' => 'Wisuda & Runway Showcase Angkatan 12',
                'category' => 'Wisuda Alumni',
                'designer' => 'Graduation Class 2025',
                'image' => '/images/site/card_commercial.png',
                'description' => 'Momen kelulusan siswa akademi lengkap dengan peragaan busana kelulusan.',
            ],
        ];

        foreach ($galleryItems as $item) {
            PortalRecord::firstOrCreate(
                [
                    'type' => 'gallery',
                    'data->title' => $item['title'],
                ],
                [
                    'type' => 'gallery',
                    'status' => 'Aktif',
                    'data' => $item,
                ]
            );
        }

        // 5. News & Event Records
        $newsItems = [
            [
                'title' => 'Siluet Model Tala Buka Audisi Talent & Runway Showcase 2026',
                'category' => 'Event',
                'event_date' => '20 Desember 2026',
                'location' => 'Pelaihari, Tanah Laut',
                'summary' => 'Audisi terbuka untuk kategori Women, Men, dan Kids yang ingin tampil di panggung fashion showcase tahunan Siluet Model Tala.',
                'content' => 'Siluet Model Tala mengundang talenta muda berbakat dari Tanah Laut dan sekitarnya untuk mengikuti Audisi Talent & Runway Showcase 2026. Peserta akan mendapatkan sesi evaluasi postur, catwalk dasar, serta kesempatan beasiswa pelatihan modeling intensif bersama mentor profesional.',
                'image' => '/images/site/card_runway.png',
            ],
            [
                'title' => 'Kolaborasi Editorial Busana Sasirangan Modern Kalimantan Selatan',
                'category' => 'News',
                'event_date' => '05 Desember 2026',
                'location' => 'Studio Utama Siluet Tala',
                'summary' => 'Para talent unggulan Siluet Model Tala dipercaya membawakan koleksi sasirangan kontemporer karya desainer lokal untuk kampanye digital.',
                'content' => 'Dalam proyek editorial terbaru bulan ini, model binaan Siluet Model Tala berkolaborasi dengan desainer wastra lokal untuk mempromosikan kain sasirangan modern ke audiens nasional melalui kampanye lookbook dan video fashion film.',
                'image' => '/images/site/card_advanced.png',
            ],
            [
                'title' => 'Workshop Beauty Class, Grooming & Confidence Building',
                'category' => 'Event',
                'event_date' => '12 Januari 2027',
                'location' => 'Aula Siluet Academy Pelaihari',
                'summary' => 'Pelatihan khusus tata rias panggung, etika berbicara di depan publik, dan teknik posing komersial untuk pemula dan member aktif.',
                'content' => 'Workshop intensif satu hari yang dirancang untuk membekali member dengan keterampilan personal branding, perawatan penampilan profesional, serta simulasi casting iklan komersial dan pageant.',
                'image' => '/images/site/card_commercial.png',
            ],
        ];

        foreach ($newsItems as $news) {
            PortalRecord::firstOrCreate(
                [
                    'type' => 'news',
                    'data->title' => $news['title'],
                ],
                [
                    'type' => 'news',
                    'status' => 'Aktif',
                    'data' => $news,
                ]
            );
        }

        // 6. Programs (Make sure programs 1-4 exist)
        $programs = Program::all();
        if ($programs->isEmpty()) {
            $defaultPrograms = [
                ['title' => 'Basic Modeling Intensive', 'category' => 'Basic Modeling', 'duration' => '8 Minggu', 'price' => 2500000, 'quota' => 20, 'status' => 'Aktif', 'image' => '/images/site/card_basic.png', 'description' => 'Untuk pemula yang ingin membangun dasar dan postur dunia modeling.'],
                ['title' => 'Advanced Editorial & Runway', 'category' => 'Advanced Modeling', 'duration' => '10 Minggu', 'price' => 3500000, 'quota' => 15, 'status' => 'Aktif', 'image' => '/images/site/card_advanced.png', 'description' => 'Tingkatkan kemampuan pose, catwalk tingkat tinggi, dan personal branding.'],
                ['title' => 'Commercial TVC & Audition', 'category' => 'Commercial Modeling', 'duration' => '6 Minggu', 'price' => 3000000, 'quota' => 18, 'status' => 'Aktif', 'image' => '/images/site/card_commercial.png', 'description' => 'Persiapan photoshoot produk, video iklan komersial, dan casting agensi.'],
                ['title' => 'Runway & High Fashion Catwalk', 'category' => 'Runway & Catwalk', 'duration' => '8 Minggu', 'price' => 3200000, 'quota' => 15, 'status' => 'Aktif', 'image' => '/images/site/card_runway.png', 'description' => 'Latihan teknik berjalan di runway bersama mentor berprestasi internasional.'],
            ];
            foreach ($defaultPrograms as $dp) {
                Program::create($dp);
            }
            $programs = Program::all();
        }

        $prog1 = $programs->first();
        $prog2 = $programs->skip(1)->first() ?? $prog1;

        // 7. Class Schedules
        $mentor1 = Mentor::first();
        $mentor2 = Mentor::skip(1)->first() ?? $mentor1;

        if ($mentor1 && $prog1) {
            ClassSchedule::firstOrCreate(
                [
                    'program_id' => $prog1->id,
                    'mentor_id' => $mentor1->id,
                    'location' => 'Studio Utama Lt. 2 - Senopati',
                ],
                [
                    'starts_at' => Carbon::now()->addDays(2)->setTime(10, 0, 0),
                    'ends_at' => Carbon::now()->addDays(2)->setTime(12, 30, 0),
                    'capacity' => 20,
                    'status' => 'scheduled',
                ]
            );
        }

        if ($mentor2 && $prog2) {
            ClassSchedule::firstOrCreate(
                [
                    'program_id' => $prog2->id,
                    'mentor_id' => $mentor2->id,
                    'location' => 'Studio Runway Hall A',
                ],
                [
                    'starts_at' => Carbon::now()->addDays(4)->setTime(14, 0, 0),
                    'ends_at' => Carbon::now()->addDays(4)->setTime(17, 0, 0),
                    'capacity' => 15,
                    'status' => 'scheduled',
                ]
            );
        }

        $this->call(RunwaySeeder::class);
        $this->call(ChatbotKnowledgeSeeder::class);

        $this->command?->info('Seeding completed successfully!');
    }
}
