<?php

namespace Tests\Feature;

use App\Models\Payment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Tests\TestCase;

class AdministrationTest extends TestCase
{
    use RefreshDatabase;

    public function test_dashboard_counts_users_and_only_shows_revenue_with_payment_access(): void
    {
        config(['services.payments.currency' => 'usd']);
        $admin = $this->person('admin', 'active', ['payments']);
        $member = $this->person('admin', 'active', []);
        $student = $this->person('student');
        $section = $this->section();
        $this->person('instructor', 'pending');
        $this->person('student')->update(['is_deleted' => true]);

        $this->actingAs($admin)->getJson('/api/admin/dashboard')->assertOk()
            ->assertJsonPath('totals.users', 5)
            ->assertJsonPath('totals.revenue', [['currency' => 'usd', 'amount' => 0]]);

        foreach ([['usd', 10.25, 'paid'], ['usd', 4.75, 'paid'], ['eur', 8.5, 'paid'], ['usd', 90, 'refunded'], ['usd', 30, 'pending']] as [$currency, $amount, $status]) {
            Payment::create([
                'student_id' => $student->id, 'section_id' => $section->id, 'currency' => $currency,
                'amount' => $amount, 'status' => $status, 'provider' => 'demo', 'expires_at' => now()->addHour(),
            ]);
        }

        $this->getJson('/api/admin/dashboard')->assertOk()->assertJsonPath('totals.revenue', [
            ['currency' => 'eur', 'amount' => 8.5],
            ['currency' => 'usd', 'amount' => 15],
        ]);
        $this->actingAs($member)->getJson('/api/admin/dashboard')->assertOk()
            ->assertJsonPath('totals.users', 5)->assertJsonMissingPath('totals.revenue');
    }

    public function test_approval_activates_an_instructor_and_is_audited(): void
    {
        $admin = $this->person('admin');
        $instructor = $this->person('instructor', 'pending');
        $this->actingAs($admin)->putJson("/api/admin/users/$instructor->id/status", ['status' => 'active'])->assertOk();
        $this->assertSame('active', $instructor->fresh()->status);
        $this->assertDatabaseHas('audit_logs', ['action' => 'user.status', 'actor_id' => $admin->id, 'subject_id' => $instructor->id]);
        $this->putJson("/api/admin/users/$admin->id/status", ['status' => 'suspended'])->assertUnprocessable();
    }

    public function test_csv_import_creates_valid_rows_and_reports_the_rest(): void
    {
        $this->department();
        $csv = "name,email,role,department,number\nAli,ali@example.test,student,CS,20260001\nBad,not-an-email,student,CS,1\nBoss,boss@example.test,admin,CS,\n";
        $this->actingAs($this->person('admin'))->post('/api/admin/users/import', ['file' => UploadedFile::fake()->createWithContent('users.csv', $csv)], ['Accept' => 'application/json'])
            ->assertOk()->assertJsonCount(1, 'created')->assertJsonCount(2, 'errors');
        $this->assertTrue(User::where('email', 'ali@example.test')->exists());
        $this->assertFalse(User::where('email', 'boss@example.test')->exists());
    }

    public function test_a_proposed_course_is_public_only_after_approval(): void
    {
        $instructor = $this->person('instructor');
        $form = ['code' => 'NEW1', 'name' => 'جديد', 'name_en' => 'New', 'description' => 'وصف', 'credit_hours' => 3, 'status' => 'pending'];
        $course = $this->actingAs($instructor)->postJson('/api/instructor/courses', $form)->assertOk()->json('course');
        $this->postJson('/api/instructor/courses', ['code' => 'NEW2', 'status' => 'published'] + $form)->assertUnprocessable();
        $this->getJson("/api/catalog/{$course['id']}")->assertNotFound();
        $this->actingAs($this->person('admin'))->putJson("/api/admin/courses/{$course['id']}", ['department_id' => $this->department()->id, 'status' => 'published'] + $form)->assertOk();
        $this->getJson("/api/catalog/{$course['id']}")->assertOk();
    }

    public function test_a_deleted_account_cannot_sign_in_and_keeps_its_records(): void
    {
        $student = $this->person('student');
        $enrollment = $this->enroll($student, $this->section());
        $admin = $this->person('admin');
        $this->actingAs($admin)->deleteJson("/api/admin/users/$student->id")->assertUnprocessable();
        $enrollment->update(['status' => 'completed', 'final_score' => 88]);
        $this->deleteJson("/api/admin/users/$admin->id")->assertUnprocessable();
        $this->deleteJson("/api/admin/users/$student->id")->assertOk();
        $this->assertSame(88.0, (float) $enrollment->fresh()->final_score);
        $this->assertNotContains($student->id, array_column($this->getJson('/api/admin/users')->json('data'), 'id'));
        $this->assertSame([$student->id], array_column($this->getJson('/api/admin/users?status=deleted')->json('data'), 'id'));
        $this->putJson("/api/admin/users/$student->id/status", ['status' => 'active'])->assertUnprocessable();
        $this->actingAs($student->fresh())->getJson('/api/student/dashboard')->assertForbidden();
        $this->app['auth']->forgetGuards();
        $this->postJson('/api/login', ['email' => $student->email, 'password' => 'secret-pass-1'])->assertForbidden();
        $this->actingAs($admin)->putJson("/api/admin/users/$student->id/restore")->assertOk();
        $this->actingAs($student->fresh())->getJson('/api/student/dashboard')->assertOk();
    }

    public function test_deleting_needs_the_accounts_permission_and_an_instructor_without_sections(): void
    {
        $teacher = $this->section()->instructor;
        $this->actingAs($this->person('admin', 'active', ['courses']))->deleteJson("/api/admin/users/$teacher->id")->assertForbidden();
        $this->actingAs($this->person('admin'))->deleteJson("/api/admin/users/$teacher->id")->assertUnprocessable();
    }

    public function test_a_faculty_owns_departments_and_goes_only_when_empty(): void
    {
        $this->actingAs($this->person('admin'));
        $id = $this->postJson('/api/admin/faculties', ['code' => 'LAW', 'name' => 'الحقوق', 'name_en' => 'Law'])->assertCreated()->json('faculty.id');
        $this->postJson('/api/admin/departments', ['code' => 'PL', 'name' => 'قانون', 'name_en' => 'Law'])->assertJsonValidationErrors('faculty_id');
        $department = $this->postJson('/api/admin/departments', ['code' => 'PL', 'name' => 'قانون', 'name_en' => 'Law', 'faculty_id' => $id])->assertCreated()->json('department.id');
        $this->deleteJson("/api/admin/faculties/$id")->assertUnprocessable();
        $this->deleteJson("/api/admin/departments/$department")->assertOk();
        $this->deleteJson("/api/admin/faculties/$id")->assertOk();
    }

    public function test_each_course_has_its_own_absence_limit_and_grade_scale(): void
    {
        $student = $this->person('student');
        $course = $this->course();
        $section = $this->section(null, [], $course);
        $this->enroll($student, $section)->update(['status' => 'completed', 'final_score' => 82]);
        $form = $course->fresh()->only(['code', 'name', 'name_en', 'description', 'credit_hours', 'department_id', 'status']);
        $scale = [['letter' => 'F', 'min' => 0, 'points' => 0], ['letter' => 'A', 'min' => 80, 'points' => 4]];
        $this->actingAs($this->person('admin'))->putJson("/api/admin/courses/$course->id", $form + ['absence_limit' => 25, 'grade_scale' => [$scale[1], ['letter' => 'F', 'min' => 10, 'points' => 0]]])->assertUnprocessable();
        $this->putJson("/api/admin/courses/$course->id", $form + ['absence_limit' => 25, 'grade_scale' => $scale])->assertOk();
        $this->actingAs($student)->getJson('/api/student/statistics')->assertJsonPath('transcript.gpa', 4);
        $this->actingAs($section->instructor)->getJson("/api/instructor/sections/$section->id/attendance")->assertJsonPath('limit', 25);
    }
}
