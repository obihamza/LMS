<?php

namespace Tests\Feature;

use App\Models\AttendanceRecord;
use App\Models\Enrollment;
use App\Models\Submission;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class LearningJourneyTest extends TestCase
{
    use RefreshDatabase;

    public function test_enrolment_respects_capacity_and_prerequisites(): void
    {
        $student = $this->person('student');
        $full = $this->section(null, ['capacity' => 1]);
        $this->enroll($this->person('student'), $full);
        $this->actingAs($student)->postJson("/api/sections/$full->id/enroll")->assertUnprocessable();

        $base = $this->course();
        $advanced = $this->section(null, [], $this->course(['prerequisite_id' => $base->id]));
        $this->actingAs($student)->postJson("/api/sections/$advanced->id/enroll")->assertUnprocessable();
        Enrollment::create(['student_id' => $student->id, 'section_id' => $this->section(null, [], $base)->id, 'status' => 'completed', 'final_score' => 70]);
        $this->actingAs($student)->postJson("/api/sections/$advanced->id/enroll")->assertCreated();
        $this->actingAs($student)->postJson("/api/sections/$advanced->id/enroll")->assertUnprocessable();
    }

    public function test_assignment_is_submitted_graded_and_published(): void
    {
        Storage::fake('local');
        $student = $this->person('student');
        $section = $this->section();
        $this->enroll($student, $section);
        $assessment = $this->assessment($section);
        $this->actingAs($student)->post("/api/assessments/$assessment->id/submit", ['body' => 'حل', 'file' => UploadedFile::fake()->create('work.pdf', 20, 'application/pdf')], ['Accept' => 'application/json'])->assertCreated();
        $this->actingAs($student)->postJson("/api/assessments/$assessment->id/submit", ['body' => 'again'])->assertUnprocessable();

        $submission = Submission::first();
        $this->actingAs($section->instructor)->putJson("/api/instructor/submissions/$submission->id/grade", ['score' => 101, 'publish' => true])->assertUnprocessable();
        $this->actingAs($section->instructor)->putJson("/api/instructor/submissions/$submission->id/grade", ['score' => 88, 'feedback' => 'جيد', 'publish' => true])->assertOk();
        $this->actingAs($student)->getJson("/api/assessments/$assessment->id")->assertJsonPath('attempts.0.score', 88);
        $this->assertSame(1, $student->unreadNotifications()->count());
    }

    public function test_late_work_is_refused_unless_allowed(): void
    {
        $student = $this->person('student');
        $section = $this->section();
        $this->enroll($student, $section);
        $strict = $this->assessment($section, ['due_at' => now()->subDay()]);
        $lenient = $this->assessment($section, ['due_at' => now()->subDay(), 'allow_late' => true]);
        $this->actingAs($student)->postJson("/api/assessments/$strict->id/submit", ['body' => 'x'])->assertUnprocessable();
        $this->actingAs($student)->postJson("/api/assessments/$lenient->id/submit", ['body' => 'x'])->assertCreated()->assertJsonPath('submission.is_late', true);
    }

    public function test_quiz_hides_the_key_marks_answers_and_enforces_time(): void
    {
        $student = $this->person('student');
        $section = $this->section();
        $this->enroll($student, $section);
        $quiz = $this->assessment($section, ['type' => 'quiz', 'duration_minutes' => 10, 'max_score' => 10, 'max_attempts' => 2]);
        $question = $quiz->questions()->create(['type' => 'choice', 'body' => '1+1', 'options' => ['2', '3'], 'correct_answer' => '2', 'points' => 1]);

        $this->actingAs($student)->postJson("/api/assessments/$quiz->id/start")->assertCreated();
        $this->getJson("/api/assessments/$quiz->id")->assertOk()->assertJsonMissing(['correct_answer' => '2']);
        $attempt = Submission::first();
        $this->postJson("/api/submissions/$attempt->id/finish", ['answers' => [$question->id => '2'], 'final' => true])->assertOk()->assertJsonPath('submission.score', 10);
        $this->postJson("/api/submissions/$attempt->id/finish", ['answers' => [], 'final' => true])->assertUnprocessable();

        $this->postJson("/api/assessments/$quiz->id/start")->assertCreated();
        $this->travel(12)->minutes();
        $second = Submission::latest('id')->first();
        $this->postJson("/api/submissions/$second->id/finish", ['answers' => [$question->id => '2'], 'final' => true])->assertOk()->assertJsonPath('submission.score', 0);
    }

    public function test_attendance_summary_counts_against_planned_meetings(): void
    {
        $student = $this->person('student');
        $section = $this->section();
        $this->enroll($student, $section);
        for ($i = 0; $i < 20; $i++) {
            $session = $section->classSessions()->create(['starts_at' => now()->subDays(30 - $i), 'ends_at' => now()->subDays(30 - $i)->addHour()]);
            if ($i < 10) {
                AttendanceRecord::create(['class_session_id' => $session->id, 'student_id' => $student->id, 'status' => $i < 2 ? 'absent' : 'present']);
            }
        }
        // 15% of 20 planned meetings allows 3 absences.
        $this->actingAs($student)->getJson('/api/student/attendance')->assertOk()
            ->assertJsonPath('courses.0.summary.allowed', 3)->assertJsonPath('courses.0.summary.remaining', 1)->assertJsonPath('courses.0.summary.rate', 80);

        $record = AttendanceRecord::where('status', 'absent')->first();
        $this->postJson("/api/attendance/$record->id/excuse", ['excuse_text' => 'مراجعة طبية'])->assertOk();
        $this->actingAs($section->instructor)->putJson("/api/instructor/attendance/$record->id/excuse", ['decision' => 'accepted'])->assertOk();
        $this->assertSame('excused', $record->fresh()->status);
    }

    public function test_gpa_uses_credit_hours(): void
    {
        $student = $this->person('student');
        foreach ([[3, 95], [1, 55]] as [$hours, $score]) {
            Enrollment::create(['student_id' => $student->id, 'section_id' => $this->section(null, [], $this->course(['credit_hours' => $hours]))->id, 'status' => 'completed', 'final_score' => $score]);
        }
        // (4.0 × 3 + 1.0 × 1) ÷ 4
        $this->actingAs($student)->getJson('/api/student/statistics')->assertJsonPath('transcript.gpa', 3.25)->assertJsonPath('transcript.passed_hours', 4);
    }

    public function test_finalising_requires_weights_of_one_hundred(): void
    {
        $student = $this->person('student');
        $section = $this->section();
        $this->enroll($student, $section);
        $first = $this->assessment($section, ['weight' => 60, 'due_at' => now()->subDay()]);
        $this->actingAs($section->instructor)->postJson("/api/instructor/sections/$section->id/finalize")->assertUnprocessable();
        $this->assessment($section, ['weight' => 40, 'due_at' => now()->subDay()]);
        Submission::create(['assessment_id' => $first->id, 'student_id' => $student->id, 'status' => 'graded', 'score' => 90, 'published_at' => now()]);
        $this->postJson("/api/instructor/sections/$section->id/finalize")->assertOk();
        $this->assertSame(54.0, Enrollment::first()->final_score);
    }

    public function test_course_panels_show_each_role_only_its_own_facts(): void
    {
        $student = $this->person('student');
        $section = $this->section();
        $this->enroll($student, $section);
        $this->assessment($section, ['title' => 'Later', 'due_at' => now()->addDays(9)]);
        $soon = $this->assessment($section, ['title' => 'Sooner', 'due_at' => now()->addDays(2)]);
        $this->assessment($section, ['title' => 'Hidden', 'due_at' => now()->addDay(), 'status' => 'draft']);

        $this->actingAs($student)->getJson('/api/student/dashboard')->assertOk()->assertJsonPath('courses.0.next_deadline.title', 'Sooner');
        $this->actingAs($student)->postJson("/api/assessments/$soon->id/submit", ['body' => 'x'])->assertCreated();
        $this->actingAs($student)->getJson('/api/sections')->assertOk()->assertJsonPath('current.0.next_deadline.title', 'Later')->assertJsonMissingPath('current.0.waiting');

        $this->actingAs($section->instructor)->getJson('/api/instructor/dashboard')->assertOk()
            ->assertJsonPath('sections.0.waiting', 1)->assertJsonPath('sections.0.next_assessment.title', 'Sooner')->assertJsonPath('sections.0.latest_activity.title', 'Sooner');
        $this->actingAs($this->person('instructor'))->getJson('/api/sections')->assertOk()->assertJsonCount(0, 'current');
    }
}
