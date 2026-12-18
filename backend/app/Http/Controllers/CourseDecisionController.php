<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\Course;
use App\Notifications\PortalNotice;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CourseDecisionController extends Controller
{
    /** Approves a proposal, or sends it back with the reason. Only a proposal that is still waiting can be decided. */
    public function __invoke(Request $request, Course $course)
    {
        $data = $request->validate(['status' => 'required|in:published,draft', 'note' => 'required_if:status,draft|nullable|string|max:500']);
        DB::transaction(function () use ($request, $course, $data) {
            // Locked so two members cannot decide the same proposal differently.
            $course = Course::lockForUpdate()->findOrFail($course->id);
            $actor = $request->user();
            if (! $actor->permitted('courses')) {
                abort_unless($actor->isDepartmentHead()
                    && $actor->instructorProfile?->department_id === $course->department_id
                    && $course->created_by !== $actor->id, 403, __('portal.forbidden'));
            }
            abort_unless($course->status === 'pending', 422, __('portal.already_decided'));
            $course->update(['status' => $data['status']]);
            AuditLog::record('course.decided', $course, ['status' => 'pending'], array_filter($data));
            $course->creator?->notify(new PortalNotice(__("portal.notice.course_$course->status"), $course->name.(filled($data['note'] ?? null) ? ": $data[note]" : ''), '/app/my-courses'));
        });

        return $this->message('saved');
    }
}
