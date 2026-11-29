<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database with the PT Nusantara Digital Solutions dataset.
     */
    public function run(): void
    {
        $this->call(DemoDataSeeder::class);
    }
}
