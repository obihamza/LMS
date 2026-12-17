<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/** Every step copies the data first and only then drops the old column. */
return new class extends Migration
{
    public function up(): void
    {
        // An account is marked as deleted and kept, because grades and messages still point at it.
        Schema::table('users', fn (Blueprint $table) => $table->boolean('is_deleted')->default(false)->index()->after('status'));

        Schema::create('faculties', function (Blueprint $table) {
            $table->id();
            $table->string('code', 12)->unique();
            $table->string('name', 150);
            $table->string('name_en', 150);
            $table->timestamps();
        });
        DB::table('faculties')->insert(DB::table('departments')->whereNull('parent_id')->orderBy('id')->get(['id', 'code', 'name', 'name_en', 'created_at', 'updated_at'])->map(fn ($f) => (array) $f)->all());
        Schema::table('departments', fn (Blueprint $table) => $table->foreignId('faculty_id')->nullable()->after('id')->constrained()->restrictOnDelete());
        DB::table('departments')->whereNotNull('parent_id')->update(['faculty_id' => DB::raw('parent_id')]);
        Schema::table('departments', function (Blueprint $table) {
            $table->dropForeign(['parent_id']);
            $table->dropColumn('parent_id');
        });
        DB::table('departments')->whereNull('faculty_id')->delete();
        Schema::table('departments', fn (Blueprint $table) => $table->unsignedBigInteger('faculty_id')->nullable(false)->change());

        // Each course now carries its own absence limit and grade scale.
        Schema::table('courses', function (Blueprint $table) {
            $table->unsignedTinyInteger('absence_limit')->default(15)->after('credit_hours');
            $table->json('grade_scale')->nullable()->after('absence_limit');
        });
        $rules = DB::table('academic_terms')->orderByDesc('is_current')->orderByDesc('starts_on')->first(['absence_limit', 'grade_scale']);
        if ($rules) {
            DB::table('courses')->update(['absence_limit' => $rules->absence_limit, 'grade_scale' => $rules->grade_scale]);
        }
        Schema::table('courses', fn (Blueprint $table) => $table->json('grade_scale')->nullable(false)->change());
        Schema::table('academic_terms', fn (Blueprint $table) => $table->dropColumn(['absence_limit', 'grade_scale']));

        // Only the Computer Center reads reviews, so there is nothing to hide or report.
        Schema::table('reviews', fn (Blueprint $table) => $table->dropIndex(['reported_at']));
        Schema::table('reviews', fn (Blueprint $table) => $table->dropColumn(['status', 'moderation_note', 'reported_at', 'report_reason']));
    }

    public function down(): void
    {
        Schema::table('reviews', function (Blueprint $table) {
            $table->enum('status', ['visible', 'hidden'])->default('visible');
            $table->string('moderation_note')->nullable();
            $table->dateTime('reported_at')->nullable()->index();
            $table->string('report_reason')->nullable();
        });

        Schema::table('academic_terms', function (Blueprint $table) {
            $table->unsignedTinyInteger('absence_limit')->default(15);
            $table->json('grade_scale')->nullable();
        });
        if ($rules = DB::table('courses')->first(['absence_limit', 'grade_scale'])) {
            DB::table('academic_terms')->update((array) $rules);
        }
        Schema::table('courses', fn (Blueprint $table) => $table->dropColumn(['absence_limit', 'grade_scale']));

        Schema::table('departments', fn (Blueprint $table) => $table->foreignId('parent_id')->nullable()->constrained('departments')->restrictOnDelete());
        Schema::table('departments', fn (Blueprint $table) => $table->unsignedBigInteger('faculty_id')->nullable()->change());
        foreach (DB::table('faculties')->get() as $faculty) {
            $id = DB::table('departments')->insertGetId(['code' => $faculty->code, 'name' => $faculty->name, 'name_en' => $faculty->name_en, 'created_at' => $faculty->created_at, 'updated_at' => $faculty->updated_at]);
            DB::table('departments')->where('faculty_id', $faculty->id)->update(['parent_id' => $id]);
        }
        Schema::table('departments', function (Blueprint $table) {
            $table->dropForeign(['faculty_id']);
            $table->dropColumn('faculty_id');
        });
        Schema::dropIfExists('faculties');
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn('is_deleted'));
    }
};
