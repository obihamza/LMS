<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('assessments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('section_id')->constrained()->cascadeOnDelete();
            $table->string('title');
            $table->enum('type', ['assignment', 'project', 'quiz', 'exam']);
            $table->text('instructions')->nullable();
            $table->decimal('weight', 5, 2)->default(10);
            $table->decimal('max_score', 6, 2)->default(100);
            $table->dateTime('opens_at')->nullable();
            $table->dateTime('due_at');
            $table->unsignedSmallInteger('duration_minutes')->nullable();
            $table->string('room', 60)->nullable();
            $table->boolean('allow_late')->default(false);
            $table->unsignedTinyInteger('late_penalty')->default(0);
            $table->unsignedTinyInteger('max_attempts')->default(1);
            $table->json('rubric')->nullable();
            $table->enum('status', ['draft', 'published'])->default('draft');
            $table->timestamps();
            $table->index(['section_id', 'status', 'due_at']);
        });

        Schema::create('questions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('assessment_id')->constrained()->cascadeOnDelete();
            $table->enum('type', ['choice', 'true_false', 'short']);
            $table->text('body');
            $table->json('options')->nullable();
            $table->text('correct_answer');
            $table->text('explanation')->nullable();
            $table->decimal('points', 5, 2)->default(1);
            $table->unsignedSmallInteger('position')->default(1);
            $table->enum('source', ['instructor', 'generated'])->default('instructor');
            $table->timestamps();
        });

        // One row per attempt. It also carries the grade, for files, quizzes and paper exams alike.
        Schema::create('submissions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('assessment_id')->constrained()->restrictOnDelete();
            $table->foreignId('student_id')->constrained('users')->restrictOnDelete();
            $table->unsignedTinyInteger('attempt')->default(1);
            $table->enum('status', ['in_progress', 'submitted', 'graded'])->default('submitted');
            $table->text('body')->nullable();
            $table->string('file_path')->nullable();
            $table->string('file_name')->nullable();
            $table->timestamp('started_at')->nullable();
            $table->timestamp('submitted_at')->nullable();
            $table->boolean('is_late')->default(false);
            $table->decimal('score', 6, 2)->nullable();
            $table->json('rubric_scores')->nullable();
            $table->text('feedback')->nullable();
            $table->foreignId('graded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('graded_at')->nullable();
            $table->timestamp('published_at')->nullable();
            $table->timestamps();
            $table->unique(['assessment_id', 'student_id', 'attempt']);
            $table->index(['student_id', 'published_at']);
        });

        Schema::create('submission_answers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('submission_id')->constrained()->cascadeOnDelete();
            $table->foreignId('question_id')->constrained()->cascadeOnDelete();
            $table->text('answer')->nullable();
            $table->decimal('score', 5, 2)->nullable();
            $table->timestamps();
            $table->unique(['submission_id', 'question_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('submission_answers');
        Schema::dropIfExists('submissions');
        Schema::dropIfExists('questions');
        Schema::dropIfExists('assessments');
    }
};
