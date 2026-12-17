<?php

namespace Tests;

use App\Models\AcademicTerm;
use App\Models\Assessment;
use App\Models\Course;
use App\Models\Department;
use App\Models\Enrollment;
use App\Models\Faculty;
use App\Models\Section;
use App\Models\User;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    private static int $counter = 0;

    protected function department(): Department
    {
        $faculty = Faculty::firstOrCreate(['code' => 'FIT'], ['name' => 'كلية', 'name_en' => 'Faculty']);

        return Department::firstOrCreate(['code' => 'CS'], ['name' => 'حاسوب', 'name_en' => 'Computing', 'faculty_id' => $faculty->id, 'degree_hours' => 132]);
    }

    protected function person(string $role, string $status = 'active', ?array $permissions = null): User
    {
        $n = ++self::$counter;
        $user = User::create(['name' => "$role $n", 'email' => "$role$n@example.test", 'password' => 'secret-pass-1', 'role' => $role, 'status' => $status, 'permissions' => $role === 'admin' ? $permissions ?? User::PERMISSIONS : null]);
        if ($role === 'student') {
            $user->studentProfile()->create(['department_id' => $this->department()->id, 'student_number' => (string) (9000 + $n)]);
        } elseif ($role === 'instructor') {
            $user->instructorProfile()->create(['department_id' => $this->department()->id]);
        }

        return $user;
    }

    protected function course(array $data = []): Course
    {
        $n = ++self::$counter;

        return Course::create($data + ['department_id' => $this->department()->id, 'code' => "T$n", 'name' => "مساق $n", 'name_en' => "Course $n", 'description' => 'وصف', 'status' => 'published']);
    }

    protected function section(?User $instructor = null, array $data = [], ?Course $course = null): Section
    {
        $term = AcademicTerm::firstOrCreate(['is_current' => true], [
            'name' => 'فصل', 'name_en' => 'Term', 'starts_on' => now()->subMonth(), 'ends_on' => now()->addMonths(2), 'enrollment_open' => true,
        ]);

        return Section::create($data + ['course_id' => ($course ?? $this->course())->id, 'academic_term_id' => $term->id, 'instructor_id' => ($instructor ?? $this->person('instructor'))->id]);
    }

    protected function enroll(User $student, Section $section): Enrollment
    {
        return Enrollment::create(['student_id' => $student->id, 'section_id' => $section->id])->fresh();
    }

    protected function assessment(Section $section, array $data = []): Assessment
    {
        return $section->assessments()->create($data + ['title' => 'واجب', 'type' => 'assignment', 'status' => 'published', 'due_at' => now()->addWeek(), 'weight' => 20, 'max_score' => 100]);
    }
}
