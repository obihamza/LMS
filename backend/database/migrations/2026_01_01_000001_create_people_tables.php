<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // A faculty is a department without a parent.
        Schema::create('departments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('parent_id')->nullable()->constrained('departments')->restrictOnDelete();
            $table->string('code', 12)->unique();
            $table->string('name');
            $table->string('name_en');
            $table->unsignedSmallInteger('degree_hours')->nullable();
            $table->timestamps();
        });

        Schema::table('users', function (Blueprint $table) {
            $table->enum('role', ['student', 'instructor', 'admin'])->default('student');
            $table->enum('status', ['active', 'pending', 'suspended', 'rejected'])->default('active');
            $table->string('phone', 30)->nullable();
            $table->json('permissions')->nullable();
            $table->index(['role', 'status']);
        });

        Schema::create('student_profiles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
            $table->foreignId('department_id')->constrained()->restrictOnDelete();
            $table->string('student_number', 20)->unique();
            $table->unsignedTinyInteger('level')->default(1);
            $table->enum('gender', ['female', 'male'])->nullable();
            $table->decimal('target_gpa', 3, 2)->nullable();
            $table->timestamps();
        });

        Schema::create('instructor_profiles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
            $table->foreignId('department_id')->constrained()->restrictOnDelete();
            $table->string('rank', 60)->nullable();
            $table->string('office', 60)->nullable();
            $table->string('office_hours', 120)->nullable();
            $table->text('bio')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('instructor_profiles');
        Schema::dropIfExists('student_profiles');
        Schema::table('users', function (Blueprint $table) {
            $table->dropIndex(['role', 'status']);
            $table->dropColumn(['role', 'status', 'phone', 'permissions']);
        });
        Schema::dropIfExists('departments');
    }
};
