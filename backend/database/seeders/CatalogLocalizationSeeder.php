<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class CatalogLocalizationSeeder extends Seeder
{
    public function run(): void
    {
        $data = json_decode(file_get_contents(__DIR__.'/data/localization.json'), true, flags: JSON_THROW_ON_ERROR);
        foreach ($data['descriptions'] as $original => $text) {
            DB::table('courses')->where('description', $original)->whereNull('description_en')->update(['description_en' => $text]);
        }
        foreach ($data['people'] as [$name, $english, $tile]) {
            DB::table('users')->where('role', 'instructor')->where('name', $name)->whereNull('name_en')
                ->update(['name_en' => $english, 'portrait_tile' => $tile]);
        }
    }
}
