<?php

namespace Tests\Feature;

use App\Models\AcademicTerm;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DecisionDeskTest extends TestCase
{
    use RefreshDatabase;

    private function kinds(?array $permissions): array
    {
        return array_column($this->actingAs($this->person('admin', 'active', $permissions))->getJson('/api/admin/dashboard')->assertOk()->json('decisions'), 'kind');
    }

    public function test_each_member_sees_only_the_decisions_they_may_take(): void
    {
        $this->enroll($this->person('student'), $this->section(null, ['capacity' => 1]));
        AcademicTerm::current()->update(['starts_on' => now()->subWeeks(5)]);
        $this->travel(-3)->days();
        $this->person('instructor', 'pending');
        $this->travelBack();
        $this->course(['status' => 'pending', 'created_by' => $this->person('instructor')->id]);

        $this->assertSame(['account', 'course', 'enrollment_open', 'seats'], $this->kinds(null));
        $this->assertSame(['account'], $this->kinds(['accounts']));
        $this->assertSame(['course', 'enrollment_open'], $this->kinds(['courses']));
        $this->assertSame(['seats'], $this->kinds(['enrollment']));
        $this->assertSame([], $this->kinds(['reports']));
    }

    public function test_the_calendar_raises_the_next_term_and_unfinished_grades(): void
    {
        $this->enroll($this->person('student'), $this->section());
        $term = AcademicTerm::current();
        $term->update(['ends_on' => now()->addWeeks(2), 'enrollment_open' => false]);
        $this->assertSame(['next_term'], $this->kinds(null));
        AcademicTerm::create(['name' => 'قادم', 'name_en' => 'Next', 'starts_on' => now()->addWeeks(4), 'ends_on' => now()->addWeeks(20)]);
        $this->assertSame([], $this->kinds(null));
        $term->update(['ends_on' => now()->subDays(2)]);
        $this->assertSame(['grades'], $this->kinds(null));
    }

    public function test_a_returned_course_needs_a_reason_and_is_decided_once(): void
    {
        $owner = $this->person('instructor');
        $course = $this->course(['status' => 'pending', 'created_by' => $owner->id]);
        $url = "/api/admin/courses/$course->id/decision";
        $this->actingAs($this->person('admin', 'active', ['enrollment']))->putJson($url, ['status' => 'published'])->assertForbidden();
        $this->actingAs($this->person('admin', 'active', ['courses']))->putJson($url, ['status' => 'draft'])->assertUnprocessable();
        $this->putJson($url, ['status' => 'draft', 'note' => 'أضف المراجع'])->assertOk();
        $this->assertSame('draft', $course->fresh()->status);
        $this->assertStringContainsString('أضف المراجع', $owner->notifications()->first()->data['body']);
        $this->putJson($url, ['status' => 'published'])->assertUnprocessable();
    }

    public function test_the_student_file_needs_the_enrolment_permission_and_hides_private_data(): void
    {
        $student = $this->person('student');
        $student->studentProfile->update(['gender' => 'female']);
        $teacher = $this->person('instructor');
        $this->enroll($student, $this->section($teacher));
        $url = "/api/admin/students/$student->id";
        foreach ([$student, $teacher, $this->person('admin', 'active', ['accounts'])] as $outsider) {
            $this->actingAs($outsider)->getJson($url)->assertForbidden();
        }
        $file = $this->actingAs($this->person('admin', 'active', ['enrollment']))->getJson($url)->assertOk()->assertJsonCount(1, 'courses')->assertJsonPath('history', null);
        $this->assertStringNotContainsString('gender', $file->getContent());
        $this->getJson("/api/admin/students/$teacher->id")->assertNotFound();
        $this->actingAs($this->person('admin'))->getJson($url)->assertOk()->assertJsonIsArray('history');
    }

    public function test_the_demo_command_never_touches_an_account_in_use(): void
    {
        $student = $this->person('student');
        $this->enroll($student, $this->section());
        $this->artisan('demo:fill-student', ['email' => $student->email])->assertFailed();
        $this->artisan('demo:fill-student', ['email' => 'nobody@example.test'])->assertFailed();
        $this->assertSame(1, $student->enrollments()->count());
    }
}
