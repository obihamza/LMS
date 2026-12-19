<?php

namespace Tests\Feature;

use App\Models\Submission;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ReviewPrivacyTest extends TestCase
{
    use RefreshDatabase;

    public function test_only_the_computer_center_ever_reads_a_review(): void
    {
        $student = $this->person('student');
        $section = $this->section();
        $this->enroll($student, $section);
        $form = ['course_rating' => 2, 'instructor_rating' => 1, 'comment' => 'SECRET-REVIEW'];
        $this->actingAs($student)->postJson("/api/sections/$section->id/review", $form)->assertCreated();
        $this->postJson("/api/sections/$section->id/review", $form)->assertUnprocessable();

        $public = ['home', 'catalog', "catalog/$section->course_id", "instructors/$section->instructor_id"];
        $pages = [
            [$student, [...$public, "sections/$section->id", 'sections', 'student/dashboard', 'student/recommendations', 'student/statistics']],
            [$section->instructor, [...$public, "sections/$section->id", 'sections', 'instructor/dashboard', "instructor/sections/$section->id/analytics"]],
        ];
        foreach ($pages as [$person, $paths]) {
            foreach ($paths as $path) {
                $body = $this->actingAs($person)->getJson("/api/$path")->assertOk()->getContent();
                foreach (['SECRET-REVIEW', '"rating"', '_rating"', 'reviews_count'] as $leak) {
                    $this->assertStringNotContainsString($leak, $body, $path);
                }
            }
            $this->getJson('/api/admin/reviews')->assertForbidden();
        }
        $this->actingAs($this->person('admin', 'active', ['courses']))->getJson('/api/admin/reviews')->assertForbidden();
        $body = $this->actingAs($this->person('admin', 'active', ['reviews']))->getJson('/api/admin/reviews')->assertOk()->assertJsonPath('reviews.data.0.comment', 'SECRET-REVIEW')->getContent();
        $this->assertStringNotContainsString($student->name, $body);
    }

    public function test_wrong_quiz_answers_lead_to_the_lesson_that_explains_them(): void
    {
        $student = $this->person('student');
        $section = $this->section();
        $this->enroll($student, $section);
        $module = $section->modules()->create(['title' => 'وحدة']);
        $module->lessons()->create(['title' => 'قراءة: التطبيع', 'type' => 'reading', 'body' => 'التطبيع يمنع تكرار البيانات.']);
        $module->lessons()->create(['title' => 'قراءة: الفهارس', 'type' => 'reading', 'body' => 'الفهارس تسرّع البحث.']);
        $quiz = $this->assessment($section, ['type' => 'quiz', 'max_score' => 2, 'due_at' => now()->subDay()]);
        $submission = Submission::create(['assessment_id' => $quiz->id, 'student_id' => $student->id, 'status' => 'graded', 'score' => 1, 'submitted_at' => now()]);
        foreach ([['ما فائدة التطبيع؟', 0], ['ما فائدة الفهارس؟', 1]] as [$body, $score]) {
            $question = $quiz->questions()->create(['type' => 'choice', 'body' => $body, 'options' => ['أ', 'ب'], 'correct_answer' => 'أ', 'points' => 1]);
            $submission->answers()->create(['question_id' => $question->id, 'answer' => $score ? 'أ' : 'ب', 'score' => $score]);
        }
        $this->actingAs($student)->getJson('/api/student/statistics')->assertJsonCount(0, 'review_lessons');
        $submission->update(['published_at' => now()]);
        $this->getJson('/api/student/statistics')->assertJsonCount(1, 'review_lessons')->assertJsonPath('review_lessons.0.title', 'قراءة: التطبيع');
    }
}
