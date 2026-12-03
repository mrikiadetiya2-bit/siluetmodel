<?php

namespace Database\Seeders;

use App\Models\PortalRecord;
use Illuminate\Database\Seeder;

class RunwaySeeder extends Seeder
{
    public function run(): void
    {
        $models = [
            [
                'name' => 'M. Fajar Shadiq',
                'age' => '22 Tahun',
                'height' => '180 cm',
                'experience' => 'Putera Kebudayaan Kalsel 2024, Runway & Cultural Pageant Talent',
                'image' => '/images/lineup/model_putera.png',
            ],
            [
                'name' => 'Marwa Al-Zahra',
                'age' => '21 Tahun',
                'height' => '174 cm',
                'experience' => 'Professional Runway & Commercial Model, Modest Fashion Showcase Alumni',
                'image' => '/images/lineup/model_marwa_full.png',
            ],
            [
                'name' => 'Siti Nur Azizah',
                'age' => '20 Tahun',
                'height' => '168 cm',
                'experience' => 'Wakil IV Galuh Kalimantan Selatan, Traditional Pageant & Sasirangan Muse',
                'image' => '/images/lineup/model_galuh.png',
            ],
            [
                'name' => 'Rian Pratama',
                'age' => '23 Tahun',
                'height' => '182 cm',
                'experience' => 'Male Editorial & Fashion Week Alumni, Menswear Brand Lookbook',
                'image' => '/images/lineup/model_suit.png',
            ],
            [
                'name' => 'Callysta Aurelia',
                'age' => '12 Tahun',
                'height' => '152 cm',
                'experience' => 'Kids & Teen Modeling Prodigy, Junior Runway & Youth Commercial',
                'image' => '/images/lineup/model_kids.png',
            ],
        ];

        foreach ($models as $m) {
            PortalRecord::firstOrCreate(
                [
                    'type' => 'runway',
                    'data->name' => $m['name'],
                ],
                [
                    'type' => 'runway',
                    'status' => 'Aktif',
                    'data' => $m,
                ]
            );
        }
    }
}

