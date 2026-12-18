<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Null accepts every type the system knows. An empty list means a written answer only.
        Schema::table('assessments', fn (Blueprint $table) => $table->json('file_types')->nullable()->after('rubric'));
        Schema::table('submissions', function (Blueprint $table) {
            $table->enum('status', ['draft', 'in_progress', 'submitted', 'returned', 'graded'])->default('submitted')->change();
            $table->dateTime('resubmit_by')->nullable()->after('feedback');
        });
    }

    public function down(): void
    {
        DB::table('submissions')->where('status', 'draft')->delete();
        DB::table('submissions')->where('status', 'returned')->update(['status' => 'submitted']);
        Schema::table('submissions', function (Blueprint $table) {
            $table->enum('status', ['in_progress', 'submitted', 'graded'])->default('submitted')->change();
            $table->dropColumn('resubmit_by');
        });
        Schema::table('assessments', fn (Blueprint $table) => $table->dropColumn('file_types'));
    }
};
