<?php

use App\Models\User;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->json('permissions')->nullable()->after('status');
            $table->string('photo_path')->nullable()->after('phone');
        });

        // Staff who already had full access keep it.
        DB::table('users')->where('role', 'admin')->update(['permissions' => json_encode(User::PERMISSIONS)]);
    }

    public function down(): void
    {
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn(['permissions', 'photo_path']));
    }
};
