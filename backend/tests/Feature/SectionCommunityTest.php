<?php

namespace Tests\Feature;

use App\Models\LessonProgress;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class SectionCommunityTest extends TestCase
{
    use RefreshDatabase;

    public function test_only_aggregated_course_scores_reach_the_assigned_teacher(): void
    {
        $section = $this->section();
        $other = $this->section(null, ['number' => 2], $section->course);
        foreach ([$other, $section, $section, $section] as $i => $s) {
            $this->enroll($this->person('student'), $s)->review()->create([
                'course_rating' => $i + 1, 'instructor_rating' => 1, 'comment' => 'private text',
            ]);
            if ($i === 2) {
                $this->actingAs($section->instructor)->getJson('/api/instructor/dashboard')->assertOk()
                    ->assertJsonPath('sections.0.course_feedback.average', null);
            }
        }
        $this->actingAs($section->instructor)->getJson('/api/instructor/dashboard')->assertOk()
            ->assertJsonPath('sections.0.course_feedback.count', 3)
            ->assertJsonPath('sections.0.course_feedback.average', 3)->assertDontSee('private text');
    }

    public function test_board_restricts_membership_replies_and_ranks(): void
    {
        $section = $this->section();
        $student = $this->person('student');
        $url = "/api/sections/$section->id/board";
        $this->actingAs($student)->getJson($url)->assertForbidden();
        $this->postJson($url, ['body' => 'outside'])->assertForbidden();
        $enrollment = $this->enroll($student, $section);
        $question = $this->postJson($url, ['body' => 'Why?'])->assertCreated()->json('id');
        $this->getJson($url)->assertOk()->assertJsonCount(0, 'leaders');
        $other = $this->section($section->instructor);
        $this->actingAs($section->instructor)->postJson("/api/sections/$other->id/board", ['body' => 'wrong section', 'parent_id' => $question])->assertNotFound();
        $this->postJson($url, ['body' => 'Answer', 'parent_id' => $question])->assertCreated();
        $this->enroll($this->person('student'), $section);
        $this->enroll($this->person('student'), $section);
        $lesson = $section->modules()->create(['title' => 'Intro'])->lessons()->create(['title' => 'Lesson', 'type' => 'reading']);
        LessonProgress::create(['student_id' => $student->id, 'lesson_id' => $lesson->id, 'completed_at' => now()]);
        $this->actingAs($student)->getJson($url)->assertOk()->assertJsonPath('posts.1.body', 'Answer')
            ->assertJsonPath('rank', 1)->assertJsonPath('leaders.0', 100);
        $enrollment->update(['status' => 'withdrawn']);
        $this->getJson($url)->assertForbidden();
    }

    public function test_goal_ranking_uses_only_eligible_courses(): void
    {
        config(['services.gemini.key' => 'test']);
        Http::preventStrayRequests();
        $student = $this->person('student');
        $first = $this->course();
        $second = $this->course();
        $this->course(['status' => 'draft']);
        Http::fake(['generativelanguage.googleapis.com/*' => Http::response(['candidates' => [[
            'finishReason' => 'STOP', 'content' => ['parts' => [['text' => json_encode(['codes' => [$second->code, $second->code]])]]],
        ]]])]);
        $this->actingAs($student)->postJson('/api/student/recommendations', ['goal' => 'Learn SQL'])
            ->assertOk()->assertJsonCount(2, 'courses')->assertJsonPath('courses.0.id', $second->id)
            ->assertJsonPath('courses.1.id', $first->id);
        Http::assertSentCount(1);
    }
}
