<?php

namespace Tests\Feature;

use App\Models\Assessment;
use App\Models\AuditLog;
use App\Models\Section;
use App\Models\Submission;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class GradeIntegrityTest extends TestCase
{
    use RefreshDatabase;

    private User $teacher;

    private User $student;

    private Section $section;

    protected function setUp(): void
    {
        parent::setUp();
        [$this->teacher, $this->student] = [$this->person('instructor'), $this->person('student')];
        $this->section = $this->section($this->teacher);
        $this->enroll($this->student, $this->section);
    }

    private function quiz(): Assessment
    {
        $quiz = $this->assessment($this->section, ['type' => 'quiz', 'duration_minutes' => 10, 'max_score' => 10, 'weight' => 100]);
        foreach (['a', 'b'] as $key) {
            $quiz->questions()->create(['type' => 'choice', 'body' => '?', 'options' => ['a', 'b'], 'correct_answer' => $key, 'points' => 1]);
        }

        return $quiz;
    }

    public function test_quiz_options_are_unique_only_within_each_question(): void
    {
        $quiz = $this->assessment($this->section, ['type' => 'quiz', 'status' => 'draft']);
        $url = "/api/instructor/assessments/$quiz->id/questions";
        $shared = ['type' => 'true_false', 'options' => ['صواب', 'خطأ'], 'points' => 1, 'source' => 'generated'];
        $questions = [
            ['body' => 'First statement', 'correct_answer' => 'صواب'] + $shared,
            ['body' => 'Second statement', 'correct_answer' => 'خطأ'] + $shared,
        ];

        $this->actingAs($this->teacher)->putJson($url, compact('questions'))->assertOk();
        $this->assertSame(2, $quiz->questions()->count());

        $questions[1]['options'] = ['صواب', 'صواب'];
        $questions[1]['correct_answer'] = 'صواب';
        $this->putJson($url, compact('questions'))->assertUnprocessable()
            ->assertJsonValidationErrors('questions.1.options.0')
            ->assertJsonMissingValidationErrors('questions.0.options.0');
        $this->assertSame('خطأ', $quiz->questions()->where('position', 2)->firstOrFail()->correct_answer);
    }

    private function fields(Assessment $work, array $change = []): array
    {
        return $change + $work->only(['title', 'type', 'weight', 'max_score', 'status']) + ['due_at' => $work->due_at->toIso8601String(), 'max_attempts' => 1];
    }

    public function test_an_abandoned_attempt_is_marked_from_its_saved_answers(): void
    {
        $quiz = $this->quiz();
        $this->actingAs($this->student)->postJson("/api/assessments/$quiz->id/start")->assertSuccessful();
        $attempt = $quiz->submissions()->first();
        $this->postJson("/api/submissions/$attempt->id/finish", ['answers' => [$quiz->questions[0]->id => 'a'], 'final' => false])->assertSuccessful();
        $this->travel(9)->minutes();
        $this->actingAs($this->teacher)->getJson("/api/instructor/assessments/$quiz->id/submissions")->assertOk();
        $this->assertSame('in_progress', $attempt->fresh()->status);

        $this->travel(5)->minutes();
        $this->getJson("/api/instructor/assessments/$quiz->id/submissions")->assertOk();
        $attempt->refresh();
        $this->assertSame('graded', $attempt->status);
        $this->assertEquals(5, $attempt->score);
        $this->assertTrue($attempt->submitted_at->equalTo($attempt->started_at->addMinutes(10)));
    }

    public function test_the_scheduler_closes_abandoned_attempts(): void
    {
        $quiz = $this->quiz();
        $attempt = Submission::create(['assessment_id' => $quiz->id, 'student_id' => $this->student->id, 'status' => 'in_progress', 'started_at' => now()->subHour()]);
        $this->artisan('schedule:test', ['--name' => 'close-expired-attempts'])->assertSuccessful();
        $this->assertSame('graded', $attempt->fresh()->status);
    }

    public function test_an_approved_final_grade_locks_its_marks(): void
    {
        $work = $this->assessment($this->section, ['weight' => 100]);
        $row = Submission::create(['assessment_id' => $work->id, 'student_id' => $this->student->id, 'status' => 'graded', 'score' => 70, 'published_at' => now()]);
        $this->section->enrollments()->update(['status' => 'completed', 'final_score' => 70]);
        $this->actingAs($this->teacher)->putJson("/api/instructor/submissions/$row->id/grade", ['score' => 95, 'publish' => true])->assertStatus(422);
        $this->putJson("/api/instructor/assessments/$work->id/marks", ['marks' => [$this->student->id => 95]])->assertStatus(422);
        $this->assertEquals(70, $row->fresh()->score);
    }

    public function test_changing_a_published_grade_is_written_in_the_audit_log(): void
    {
        $work = $this->assessment($this->section);
        $row = Submission::create(['assessment_id' => $work->id, 'student_id' => $this->student->id, 'status' => 'submitted']);
        $this->actingAs($this->teacher)->putJson("/api/instructor/submissions/$row->id/grade", ['score' => 70, 'publish' => true])->assertSuccessful();
        $this->assertSame(0, AuditLog::where('action', 'grade.changed')->count());
        $this->putJson("/api/instructor/submissions/$row->id/grade", ['score' => 80, 'publish' => true])->assertSuccessful();
        $this->assertSame(1, AuditLog::where('action', 'grade.changed')->where('actor_id', $this->teacher->id)->count());
    }

    public function test_the_basis_of_a_mark_is_fixed_once_students_start(): void
    {
        $work = $this->assessment($this->section);
        $this->actingAs($this->teacher)->putJson("/api/instructor/assessments/$work->id", $this->fields($work, ['max_score' => 50]))->assertSuccessful();
        Submission::create(['assessment_id' => $work->id, 'student_id' => $this->student->id, 'status' => 'submitted']);
        $work->refresh();
        $this->putJson("/api/instructor/assessments/$work->id", $this->fields($work, ['max_score' => 20]))->assertStatus(422);
        $this->putJson("/api/instructor/assessments/$work->id", $this->fields($work, ['title' => 'عنوان أوضح']))->assertSuccessful();
    }

    public function test_a_failed_course_can_be_taken_again_and_a_passed_one_cannot(): void
    {
        foreach ([[40, false], [90, true]] as [$score, $passed]) {
            $course = $this->course();
            $student = $this->person('student');
            $this->enroll($student, $this->section(null, [], $course))->update(['status' => 'completed', 'final_score' => $score]);
            $again = $this->section(null, ['number' => 2], $course);
            $this->actingAs($student)->getJson("/api/catalog/$course->id")->assertOk()->assertJsonPath('passed', $passed);
            $this->postJson("/api/sections/$again->id/enroll")->assertStatus($passed ? 422 : 201);
        }
    }

    public function test_the_rating_column_needs_the_reviews_permission(): void
    {
        $this->actingAs($this->person('admin', 'active', ['reports']))->getJson('/api/admin/reports/courses')->assertOk()->assertDontSee('rating');
        $this->actingAs($this->person('admin', 'active', ['reports', 'reviews']))->getJson('/api/admin/reports/courses')->assertOk()->assertSee('rating');
    }

    public function test_a_replaced_excuse_removes_the_old_file(): void
    {
        Storage::fake();
        $session = $this->section->classSessions()->create(['starts_at' => now()->subDay(), 'ends_at' => now()->subDay()->addHour()]);
        $record = $session->records()->create(['student_id' => $this->student->id, 'status' => 'absent']);
        $send = fn () => $this->actingAs($this->student)->post("/api/attendance/$record->id/excuse", ['excuse_text' => 'مراجعة طبية', 'file' => UploadedFile::fake()->create('a.pdf', 10, 'application/pdf')], ['Accept' => 'application/json']);
        $send()->assertSuccessful();
        $record->fresh()->update(['excuse_status' => 'rejected']);
        $send()->assertSuccessful();
        $this->assertCount(1, Storage::files('excuses'));
    }
}
