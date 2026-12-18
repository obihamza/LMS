<?php

namespace Tests\Feature;

use App\Models\AiInteraction;
use App\Models\Submission;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Covers the demo mode. No test calls the live API. */
class AssistantTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['services.gemini.key' => null]);
    }

    public function test_answers_come_from_the_enrolled_course_only(): void
    {
        $student = $this->person('student');
        $section = $this->section();
        $module = $section->modules()->create(['title' => 'التطبيع']);
        $module->lessons()->create(['title' => 'قراءة: التطبيع', 'type' => 'reading', 'body' => 'التطبيع يمنع تكرار البيانات.']);
        $this->actingAs($student)->postJson("/api/sections/$section->id/chat", ['question' => 'ما هو التطبيع؟'])->assertForbidden();
        $this->enroll($student, $section);
        $this->postJson("/api/sections/$section->id/chat", ['question' => 'ما هو التطبيع؟'])->assertOk()->assertJsonPath('demo', true)->assertJsonPath('output.lessons.0.title', 'قراءة: التطبيع');
        $this->assertSame('demo', AiInteraction::first()->status);
    }

    public function test_question_drafts_are_valid_but_never_saved_automatically(): void
    {
        $section = $this->section();
        $ids = [];
        foreach (['أ', 'ب', 'ج', 'د'] as $title) {
            $module = $section->modules()->create(['title' => "وحدة $title"]);
            $module->lessons()->create(['title' => $title, 'type' => 'reading', 'body' => "ملخص $title."]);
            $ids[] = $module->id;
        }
        $questions = $this->actingAs($section->instructor)->postJson("/api/instructor/sections/$section->id/draft-questions", ['module_ids' => $ids, 'count' => 6, 'type' => 'mixed', 'difficulty' => 'easy'])->assertOk()->json('output.questions');
        $this->assertCount(6, $questions);
        foreach ($questions as $q) {
            $this->assertTrue($q['type'] === 'short' || in_array($q['correct_answer'], $q['options'], true));
        }
        $this->assertDatabaseCount('questions', 0);
    }

    public function test_a_grading_suggestion_never_changes_the_grade(): void
    {
        $student = $this->person('student');
        $section = $this->section();
        $this->enroll($student, $section);
        $submission = Submission::create(['assessment_id' => $this->assessment($section)->id, 'student_id' => $student->id, 'status' => 'submitted', 'body' => 'إجابة']);
        $this->actingAs($section->instructor)->postJson("/api/instructor/submissions/$submission->id/suggest-grade")->assertOk()->assertJsonPath('demo', true);
        $this->assertNull($submission->fresh()->score);
        $this->actingAs($student)->postJson("/api/instructor/submissions/$submission->id/suggest-grade")->assertForbidden();
    }
}
