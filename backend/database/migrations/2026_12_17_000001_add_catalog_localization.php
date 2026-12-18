<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('courses', fn (Blueprint $table) => $table->text('description_en')->nullable());
        Schema::table('users', function (Blueprint $table) {
            $table->string('name_en')->nullable();
            $table->unsignedTinyInteger('portrait_tile')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('courses', fn (Blueprint $table) => $table->dropColumn('description_en'));
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn(['name_en', 'portrait_tile']));
    }
};
