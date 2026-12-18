<?php

namespace Tests\Feature;

use App\Models\Submission;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AuthorizationTest extends TestCase
{
    use RefreshDatabase;

    public function test_each_role_is_kept_to_its_own_area(): void
    {
        $student = $this->person('student');
        $instructor = $this->person('instructor');
        $admin = $this->person('admin');
        $this->actingAs($student)->getJson('/api/admin/users')->assertForbidden();
        $this->actingAs($student)->getJson('/api/instructor/dashboard')->assertForbidden();
        $this->actingAs($instructor)->getJson('/api/admin/dashboard')->assertForbidden();
        $this->actingAs($instructor)->getJson('/api/student/statistics')->assertForbidden();
        $this->actingAs($admin)->getJson('/api/student/statistics')->assertForbidden();
    }

    public function test_a_student_sees_only_enrolled_sections(): void
    {
        $student = $this->person('student');
        $mine = $this->section();
        $other = $this->section();
        $this->enroll($student, $mine);
        $this->actingAs($student)->getJson("/api/sections/$mine->id")->assertOk();
        $this->actingAs($student)->getJson("/api/sections/$other->id")->assertForbidden();
    }

    public function test_a_student_cannot_open_another_students_file_or_attempt(): void
    {
        [$owner, $classmate] = [$this->person('student'), $this->person('student')];
        $section = $this->section();
        $this->enroll($owner, $section);
        $this->enroll($classmate, $section);
        $submission = Submission::create(['assessment_id' => $this->assessment($section)->id, 'student_id' => $owner->id, 'status' => 'submitted', 'body' => 'private']);
        $this->actingAs($classmate)->getJson("/api/submissions/$submission->id/file")->assertForbidden();
        $this->actingAs($classmate)->postJson("/api/submissions/$submission->id/finish", ['answers' => [], 'final' => true])->assertForbidden();
        $this->actingAs($classmate)->getJson("/api/assessments/$submission->assessment_id")->assertOk()->assertDontSee('private');
    }

    public function test_an_instructor_cannot_touch_a_colleagues_section(): void
    {
        $section = $this->section();
        $student = $this->person('student');
        $this->enroll($student, $section);
        $submission = Submission::create(['assessment_id' => $this->assessment($section)->id, 'student_id' => $student->id, 'status' => 'submitted']);
        $this->actingAs($this->person('instructor'));
        foreach (['students', 'gradebook', 'analytics', 'attendance'] as $page) {
            $this->getJson("/api/instructor/sections/$section->id/$page")->assertForbidden();
        }
        $this->getJson("/api/instructor/submissions/$submission->id")->assertForbidden();
        $this->putJson("/api/instructor/submissions/$submission->id/grade", ['score' => 90, 'publish' => true])->assertForbidden();
        $this->assertNull($submission->fresh()->score);
    }

    public function test_drafts_and_unpublished_grades_stay_hidden(): void
    {
        $student = $this->person('student');
        $section = $this->section();
        $this->enroll($student, $section);
        $draft = $this->assessment($section, ['status' => 'draft']);
        $this->actingAs($student)->getJson("/api/assessments/$draft->id")->assertForbidden();

        $graded = $this->assessment($section);
        Submission::create(['assessment_id' => $graded->id, 'student_id' => $student->id, 'status' => 'graded', 'score' => 77, 'feedback' => 'hidden note']);
        $this->actingAs($student)->getJson("/api/assessments/$graded->id")->assertOk()->assertJsonPath('attempts.0.score', null)->assertDontSee('hidden note');
        $this->actingAs($student)->getJson('/api/student/statistics')->assertOk()->assertJsonPath('courses.0.grade', null);
    }

    public function test_students_cannot_message_each_other(): void
    {
        $student = $this->person('student');
        $section = $this->section();
        $this->enroll($student, $section);
        $this->actingAs($student)->postJson('/api/messages/'.$this->person('student')->id, ['body' => 'hi'])->assertForbidden();
        $this->actingAs($student)->postJson("/api/messages/$section->instructor_id", ['body' => 'hi'])->assertCreated();
    }
}
