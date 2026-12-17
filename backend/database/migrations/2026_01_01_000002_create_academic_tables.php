<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('academic_terms', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('name_en');
            $table->date('starts_on');
            $table->date('ends_on');
            $table->boolean('is_current')->default(false);
            $table->boolean('enrollment_open')->default(false);
            // Policies live on the term so a later change never rewrites past results.
            $table->unsignedTinyInteger('absence_limit')->default(15);
            $table->json('grade_scale');
            $table->timestamps();
        });

        Schema::create('courses', function (Blueprint $table) {
            $table->id();
            $table->foreignId('department_id')->constrained()->restrictOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('prerequisite_id')->nullable()->constrained('courses')->nullOnDelete();
            $table->string('code', 20)->unique();
            $table->string('name');
            $table->string('name_en');
            $table->text('description');
            $table->text('description_en')->nullable();
            $table->decimal('price', 8, 2)->default(0);
            $table->unsignedTinyInteger('credit_hours')->default(3);
            $table->enum('status', ['draft', 'pending', 'published', 'archived'])->default('draft')->index();
            $table->timestamps();
        });

        Schema::create('sections', function (Blueprint $table) {
            $table->id();
            $table->foreignId('course_id')->constrained()->restrictOnDelete();
            $table->foreignId('academic_term_id')->constrained()->restrictOnDelete();
            $table->foreignId('instructor_id')->constrained('users')->restrictOnDelete();
            $table->unsignedSmallInteger('number')->default(1);
            $table->unsignedSmallInteger('capacity')->default(40);
            $table->enum('status', ['open', 'closed'])->default('open');
            $table->timestamps();
            $table->unique(['course_id', 'academic_term_id', 'number']);
        });

        Schema::create('enrollments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('student_id')->constrained('users')->restrictOnDelete();
            $table->foreignId('section_id')->constrained()->restrictOnDelete();
            $table->enum('status', ['enrolled', 'withdrawn', 'completed'])->default('enrolled');
            // The approved final mark is an official decision, so it is the one result we store.
            $table->decimal('final_score', 5, 2)->nullable();
            $table->timestamp('finalized_at')->nullable();
            $table->timestamps();
            $table->unique(['student_id', 'section_id']);
            $table->index(['section_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('enrollments');
        Schema::dropIfExists('sections');
        Schema::dropIfExists('courses');
        Schema::dropIfExists('academic_terms');
    }
};
