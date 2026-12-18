<?php

namespace Tests\Feature;

use App\Models\Assessment;
use App\Models\AuditLog;
use App\Models\Section;
use App\Models\Submission;
use App\Models\User;
use App\Services\SectionAnalytics;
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

    public function test_instructors_cannot_read_draft_or_in_progress_submission_content(): void
    {
        $work = $this->assessment($this->section);
        foreach (['draft', 'in_progress'] as $attempt => $status) {
            $row = Submission::create(['assessment_id' => $work->id, 'student_id' => $this->student->id, 'attempt' => $attempt + 1, 'status' => $status, 'body' => 'Private unsent answer']);
            $this->actingAs($this->teacher)->getJson("/api/instructor/submissions/$row->id")->assertNotFound();
        }
    }

    public function test_instructors_cannot_grade_a_student_draft(): void
    {
        $work = $this->assessment($this->section);
        $draft = Submission::create(['assessment_id' => $work->id, 'student_id' => $this->student->id, 'status' => 'draft', 'body' => 'Not handed in']);
        $this->actingAs($this->teacher)->putJson("/api/instructor/submissions/$draft->id/grade", [
            'score' => 100, 'publish' => true,
        ])->assertStatus(422);
        $this->assertNull($draft->fresh()->score);
        $this->assertNull($draft->fresh()->published_at);
    }

    public function test_rubric_criteria_must_add_up_to_the_assessment_maximum(): void
    {
        $work = $this->assessment($this->section, ['max_score' => 100, 'rubric' => [['name' => 'Quality', 'max' => 100]]]);
        $data = $this->fields($work) + ['rubric' => [['name' => 'Quality', 'max' => 90]]];
        $this->actingAs($this->teacher)->putJson("/api/instructor/assessments/$work->id", $data)->assertUnprocessable();
        $data['rubric'][0]['max'] = 100;
        $this->putJson("/api/instructor/assessments/$work->id", $data)->assertSuccessful();
    }

    public function test_rubric_scores_cannot_exceed_their_criterion_maximum(): void
    {
        $work = $this->assessment($this->section, ['max_score' => 100, 'rubric' => [['name' => 'Research', 'max' => 30], ['name' => 'Clarity', 'max' => 70]]]);
        $row = Submission::create(['assessment_id' => $work->id, 'student_id' => $this->student->id, 'status' => 'submitted']);
        $this->actingAs($this->teacher)->putJson("/api/instructor/submissions/$row->id/grade", [
            'score' => 100, 'publish' => true, 'rubric_scores' => [31, 69],
        ])->assertUnprocessable();
        $this->assertNull($row->fresh()->score);
    }

    public function test_rubric_scores_must_match_the_total_grade(): void
    {
        $work = $this->assessment($this->section, ['max_score' => 100, 'rubric' => [['name' => 'Research', 'max' => 30], ['name' => 'Clarity', 'max' => 70]]]);
        $row = Submission::create(['assessment_id' => $work->id, 'student_id' => $this->student->id, 'status' => 'submitted']);
        $this->actingAs($this->teacher)->putJson("/api/instructor/submissions/$row->id/grade", [
            'score' => 80, 'publish' => true, 'rubric_scores' => [30, 40],
        ])->assertUnprocessable();
        $this->putJson("/api/instructor/submissions/$row->id/grade", [
            'score' => 80, 'publish' => true, 'rubric_scores' => [30, 50],
        ])->assertSuccessful();
        $this->assertSame(80.0, $row->fresh()->score);
    }

    public function test_answer_scores_cannot_exceed_question_points(): void
    {
        $quiz = $this->quiz();
        $question = $quiz->questions()->first();
        $row = Submission::create(['assessment_id' => $quiz->id, 'student_id' => $this->student->id, 'status' => 'submitted']);
        $answer = $row->answers()->create(['question_id' => $question->id, 'answer' => 'a']);
        $this->actingAs($this->teacher)->putJson("/api/instructor/submissions/$row->id/grade", [
            'score' => 10, 'publish' => true, 'answer_scores' => [$answer->id => $question->points + 1],
        ])->assertUnprocessable();
        $this->assertNull($answer->fresh()->score);
        $this->assertNull($row->fresh()->score);
    }

    public function test_online_grade_matches_the_question_score_breakdown(): void
    {
        $quiz = $this->quiz();
        $questions = $quiz->questions;
        $row = Submission::create(['assessment_id' => $quiz->id, 'student_id' => $this->student->id, 'status' => 'submitted']);
        $answers = $questions->map(fn ($question) => $row->answers()->create(['question_id' => $question->id, 'answer' => 'a']));
        $scores = [$answers[0]->id => 1, $answers[1]->id => 0];
        $this->actingAs($this->teacher)->putJson("/api/instructor/submissions/$row->id/grade", [
            'score' => 10, 'publish' => true, 'answer_scores' => $scores,
        ])->assertUnprocessable();
        $this->putJson("/api/instructor/submissions/$row->id/grade", [
            'score' => 5, 'publish' => true, 'answer_scores' => $scores,
        ])->assertSuccessful();
        $this->assertSame(5.0, $row->fresh()->score);
    }

    public function test_questions_cannot_be_attached_to_written_assessments(): void
    {
        $work = $this->assessment($this->section);
        $this->actingAs($this->teacher)->putJson("/api/instructor/assessments/$work->id/questions", ['questions' => []])->assertStatus(422);
        $this->assertSame(0, $work->questions()->count());
    }

    public function test_true_false_questions_have_exactly_two_answers(): void
    {
        $quiz = $this->quiz();
        $question = ['type' => 'true_false', 'body' => 'A statement', 'correct_answer' => 'True', 'points' => 1, 'options' => ['True', 'False', 'Maybe']];
        $this->actingAs($this->teacher)->putJson("/api/instructor/assessments/$quiz->id/questions", ['questions' => [$question]])->assertUnprocessable();
        $question['options'] = ['True', 'False'];
        $this->putJson("/api/instructor/assessments/$quiz->id/questions", ['questions' => [$question]])->assertSuccessful();
        $this->assertSame(1, $quiz->questions()->count());
    }

    public function test_draft_assessments_are_not_used_for_hard_question_analytics(): void
    {
        $draft = $this->assessment($this->section, ['type' => 'quiz', 'status' => 'draft']);
        $question = $draft->questions()->create(['type' => 'choice', 'body' => 'Draft question', 'options' => ['a', 'b'], 'correct_answer' => 'a', 'points' => 1]);
        for ($attempt = 1; $attempt <= SectionAnalytics::MIN_GROUP; $attempt++) {
            $student = $attempt === 1 ? $this->student : $this->person('student');
            if ($student->id !== $this->student->id) {
                $this->enroll($student, $this->section);
            }
            $row = Submission::create(['assessment_id' => $draft->id, 'student_id' => $student->id, 'status' => 'graded', 'score' => 0]);
            $row->answers()->create(['question_id' => $question->id, 'answer' => 'b', 'score' => 0]);
        }

        $this->assertCount(0, app(SectionAnalytics::class)->build($this->section)['questions']);
    }

    public function test_hard_question_analytics_counts_students_instead_of_repeated_attempts(): void
    {
        $quiz = $this->quiz();
        $question = $quiz->questions()->first();
        for ($attempt = 1; $attempt <= SectionAnalytics::MIN_GROUP; $attempt++) {
            $row = Submission::create(['assessment_id' => $quiz->id, 'student_id' => $this->student->id, 'attempt' => $attempt, 'status' => 'graded', 'score' => 0, 'published_at' => now()]);
            $row->answers()->create(['question_id' => $question->id, 'answer' => 'b', 'score' => 0]);
        }
        $this->assertCount(0, app(SectionAnalytics::class)->build($this->section)['questions']);

        for ($index = 0; $index < SectionAnalytics::MIN_GROUP - 1; $index++) {
            $student = $this->person('student');
            $this->enroll($student, $this->section);
            $row = Submission::create(['assessment_id' => $quiz->id, 'student_id' => $student->id, 'status' => 'graded', 'score' => 0, 'published_at' => now()]);
            $row->answers()->create(['question_id' => $question->id, 'answer' => 'b', 'score' => 0]);
        }
        $this->assertCount(1, app(SectionAnalytics::class)->build($this->section)['questions']);
    }

    public function test_hard_question_average_weights_each_student_once(): void
    {
        $quiz = $this->assessment($this->section, ['type' => 'quiz', 'max_score' => 100]);
        $question = $quiz->questions()->create(['type' => 'choice', 'body' => 'Weighted question', 'options' => ['a', 'b'], 'correct_answer' => 'a', 'points' => 1]);
        for ($attempt = 1; $attempt <= SectionAnalytics::MIN_GROUP; $attempt++) {
            $row = Submission::create(['assessment_id' => $quiz->id, 'student_id' => $this->student->id, 'attempt' => $attempt, 'status' => 'graded', 'score' => 0, 'published_at' => now()]);
            $row->answers()->create(['question_id' => $question->id, 'answer' => 'b', 'score' => 0]);
        }
        for ($index = 0; $index < SectionAnalytics::MIN_GROUP - 1; $index++) {
            $student = $this->person('student');
            $this->enroll($student, $this->section);
            $row = Submission::create(['assessment_id' => $quiz->id, 'student_id' => $student->id, 'status' => 'graded', 'score' => 100, 'published_at' => now()]);
            $row->answers()->create(['question_id' => $question->id, 'answer' => 'a', 'score' => 1]);
        }

        $questions = app(SectionAnalytics::class)->build($this->section)['questions'];
        $this->assertEquals(80, $questions->first()['correct']);
    }

    public function test_gender_analytics_hides_groups_smaller_than_the_privacy_threshold(): void
    {
        for ($index = 0; $index < 9; $index++) {
            $student = $this->person('student');
            $student->studentProfile->update(['gender' => $index < 4 ? 'female' : 'male']);
            $this->enroll($student, $this->section);
        }
        $this->assertNull(app(SectionAnalytics::class)->build($this->section)['gender']);

        $student = $this->person('student');
        $student->studentProfile->update(['gender' => 'female']);
        $this->enroll($student, $this->section);
        $this->assertSame(['female' => 5, 'male' => 5], app(SectionAnalytics::class)->build($this->section)['gender']);
    }

    public function test_bulk_grade_publication_does_not_notify_twice(): void
    {
        $work = $this->assessment($this->section);
        $row = Submission::create(['assessment_id' => $work->id, 'student_id' => $this->student->id, 'status' => 'graded', 'score' => 70]);
        $url = "/api/instructor/assessments/$work->id/publish-grades";
        $this->actingAs($this->teacher)->postJson($url)->assertSuccessful();
        $this->assertNotNull($row->fresh()->published_at);
        $this->assertSame(1, $this->student->notifications()->count());
        $this->postJson($url)->assertSuccessful();
        $this->assertSame(1, $this->student->notifications()->count());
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
