<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Tests\TestCase;

class AdminDayOneTest extends TestCase
{
    use RefreshDatabase;

    public function test_an_admin_can_set_up_and_manage_enrolment(): void
    {
        $this->withHeader('Origin', config('app.url'));
        $admin = User::factory()->create(['role' => 'admin', 'permissions' => User::PERMISSIONS]);
        $this->getJson('/api/admin/dashboard')->assertUnauthorized();
        $this->postJson('/api/login', ['email' => $admin->email, 'password' => 'password'])
            ->assertOk()->assertJsonPath('user.id', $admin->id);
        $this->getJson('/api/admin/dashboard')->assertOk()->assertJsonPath('decisions.0.kind', 'no_term');

        $faculty = $this->postJson('/api/admin/faculties', [
            'code' => 'ENG', 'name' => 'Engineering', 'name_en' => 'Engineering',
        ])->assertCreated()->json('faculty.id');
        $department = $this->postJson('/api/admin/departments', [
            'faculty_id' => $faculty, 'code' => 'CS', 'name' => 'Computing', 'name_en' => 'Computing',
        ])->assertCreated()->json('department.id');
        $this->deleteJson("/api/admin/faculties/$faculty")->assertUnprocessable();

        $term = $this->postJson('/api/admin/terms', [
            'name' => 'Fall', 'name_en' => 'Fall', 'starts_on' => '2026-10-01',
            'ends_on' => '2026-12-31', 'is_current' => true, 'enrollment_open' => true,
        ])->assertCreated()->json('term.id');
        $teacher = $this->postJson('/api/admin/users', [
            'name' => 'Teacher', 'email' => 'teacher@example.test', 'password' => 'pass12345',
            'role' => 'instructor', 'department_id' => $department,
        ])->assertCreated()->json('user.id');

        $this->post('/api/admin/users/import', [
            'file' => UploadedFile::fake()->createWithContent('students.csv', "name,email,role,department,number\nStudent,student@example.test,student,CS,ST001\nInvalid,invalid@example.test,student,nope,ST002"),
        ], ['Accept' => 'application/json'])->assertOk()->assertJsonCount(1, 'created')->assertJsonCount(1, 'errors');

        $course = $this->postJson('/api/admin/courses', [
            'department_id' => $department, 'code' => 'CS101', 'name' => 'Intro', 'name_en' => 'Intro',
            'description' => 'Computing essentials', 'price' => null, 'credit_hours' => 3, 'status' => 'published',
        ])->assertCreated()->json('course.id');
        $section = $this->postJson('/api/admin/sections', [
            'course_id' => $course, 'academic_term_id' => $term, 'instructor_id' => $teacher,
            'number' => 1, 'capacity' => 1, 'status' => 'open',
        ])->assertCreated()->json('section.id');

        $student = User::where('email', 'student@example.test')->firstOrFail();
        $this->getJson("/api/admin/sections/$section/enrollments?search=ST001")
            ->assertOk()->assertJsonPath('matches.0.id', $student->id);
        $this->postJson("/api/admin/sections/$section/enrollments", ['student_id' => $student->id])->assertCreated();
        $other = User::factory()->create();
        $this->postJson("/api/admin/sections/$section/enrollments", ['student_id' => $other->id])->assertUnprocessable();
        $id = $this->getJson("/api/admin/sections/$section/enrollments")->assertOk()->json('enrollments.0.id');
        $this->putJson("/api/admin/enrollments/$id/withdraw")->assertOk();
        $this->assertDatabaseHas('enrollments', ['id' => $id, 'status' => 'withdrawn']);
        $this->deleteJson("/api/admin/users/$student->id")->assertOk();
        $this->putJson("/api/admin/users/$student->id/restore")->assertOk();

        $this->postJson('/api/logout')->assertNoContent();
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/session')->assertOk()->assertJsonPath('user', null);
    }

    public function test_admin_sections_and_student_accounts_are_separately_authorized(): void
    {
        $accountManager = User::factory()->create(['role' => 'admin', 'permissions' => ['accounts']]);
        $admin = User::factory()->create(['role' => 'admin', 'permissions' => User::PERMISSIONS]);

        $this->actingAs($accountManager)->getJson('/api/admin/users')->assertOk()->assertJsonCount(0, 'data');
        $this->putJson("/api/admin/users/$admin->id/status", ['status' => 'suspended'])->assertForbidden();
        $this->postJson('/api/admin/faculties', [])->assertForbidden();
        $this->getJson('/api/admin/sections')->assertForbidden();

        $student = User::factory()->create();
        $this->actingAs($student)->getJson('/api/admin/dashboard')->assertForbidden();
        $this->getJson('/api/admin/users')->assertForbidden();
    }
}
