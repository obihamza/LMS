<?php

namespace App\Services;

use App\Models\Assessment;
use App\Models\Section;
use App\Models\Submission;
use App\Models\User;
use Illuminate\Support\Collection;

/** The few facts a course panel shows beside the course itself. */
class SectionPanels
{
    /** The nearest published work this student still has to hand in, keyed by section. Returned work counts until its new deadline. */
    public function nextDeadlines(User $student, Collection $sectionIds): Collection
    {
        return Assessment::published()->whereIn('section_id', $sectionIds)
            ->with(['submissions' => fn ($q) => $q->where('student_id', $student->id)->orderBy('attempt')])->get()
            ->reject(fn (Assessment $a) => in_array($a->submissions->where('status', '!=', 'draft')->last()?->status, ['submitted', 'graded'], true))
            ->map(fn (Assessment $a) => ['due_at' => $a->windowFor($a->submissions)['deadline']] + $a->only(['id', 'section_id', 'title', 'type']))
            ->filter(fn (array $a) => $a['due_at']->isFuture())->sortBy('due_at')->unique('section_id')->keyBy('section_id');
    }

    /** What an instructor needs to know about each section, keyed by section. */
    public function teaching(Collection $sections): Collection
    {
        $ids = $sections->pluck('id');
        $waiting = Submission::where('submissions.status', 'submitted')->join('assessments', 'assessments.id', '=', 'assessment_id')->whereIn('section_id', $ids)
            ->selectRaw('section_id, count(*) as total')->groupBy('section_id')->pluck('total', 'section_id');
        $next = Assessment::published()->whereIn('section_id', $ids)->where('due_at', '>=', now())->orderBy('due_at')
            ->get(['id', 'section_id', 'title', 'type', 'due_at'])->unique('section_id')->keyBy('section_id');
        $latest = $ids->mapWithKeys(fn ($id) => [$id => Submission::with('assessment:id,title')->whereNotNull('submitted_at')
            ->whereHas('assessment', fn ($q) => $q->where('section_id', $id))->latest('submitted_at')->first()]);

        return $sections->mapWithKeys(fn (Section $s) => [$s->id => [
            'department' => $s->course->department?->only(['name', 'name_en']),
            'waiting' => (int) ($waiting[$s->id] ?? 0),
            'next_assessment' => $next->get($s->id),
            'latest_activity' => ($l = $latest->get($s->id)) ? ['title' => $l->assessment->title, 'at' => $l->submitted_at] : null,
        ]]);
    }
}
