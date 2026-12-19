<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Announcement;
use App\Models\AuditLog;
use App\Models\Review;
use App\Models\User;
use App\Notifications\PortalNotice;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Notification;

class ModerationController extends Controller
{
    /** What students wrote, for the Computer Center alone. Authors stay anonymous here too. */
    public function reviews(Request $request)
    {
        $filters = $request->validate(['search' => 'nullable|string|max:80', 'stars' => 'nullable|in:low,middle,high', 'comment' => 'boolean']);
        $query = Review::query()
            ->when($filters['search'] ?? null, fn ($q, $s) => $q->whereHas('enrollment.section', fn ($q) => $q
                ->whereHas('course', fn ($q) => $q->where('name', 'like', "%$s%")->orWhere('name_en', 'like', "%$s%")->orWhere('code', 'like', "%$s%"))
                ->orWhereHas('instructor', fn ($q) => $q->where('name', 'like', "%$s%"))))
            ->when($filters['comment'] ?? false, fn ($q) => $q->whereNotNull('comment'));
        $stars = (clone $query)->selectRaw('course_rating, count(*) as total')->groupBy('course_rating')->pluck('total', 'course_rating');

        return [
            'summary' => [
                'count' => (clone $query)->count(), 'course' => round((float) (clone $query)->avg('course_rating'), 1), 'instructor' => round((float) (clone $query)->avg('instructor_rating'), 1),
                'stars' => collect([5, 4, 3, 2, 1])->map(fn ($n) => ['stars' => $n, 'count' => (int) ($stars[$n] ?? 0)]),
            ],
            'reviews' => $query->with('enrollment.section.course:id,code,name,name_en', 'enrollment.section.instructor:id,name', 'enrollment.section.term:id,name,name_en')
                ->when($filters['stars'] ?? null, fn ($q, $s) => $q->whereBetween('course_rating', ['low' => [1, 2], 'middle' => [3, 3], 'high' => [4, 5]][$s]))
                ->orderByRaw('comment is null')->latest()->latest('id')->paginate($this->pageSize($request, 15))
                ->through(fn ($r) => $r->only(['id', 'course_rating', 'instructor_rating', 'comment']) + ['course' => $r->enrollment->section->course, 'instructor' => $r->enrollment->section->instructor, 'term' => $r->enrollment->section->term]),
        ];
    }

    public function announce(Request $request)
    {
        $data = $request->validate(['title' => 'required|string|max:150', 'body' => 'required|string|max:3000', 'event_at' => 'nullable|date']);
        $announcement = Announcement::create(['author_id' => $request->user()->id, 'event_at' => $request->date('event_at')?->utc()] + $data);
        User::active()->where('role', '!=', 'admin')->chunkById(200, fn ($users) => Notification::send($users, new PortalNotice($data['title'], $data['body'], '/app/announcements')));
        AuditLog::record('announcement.created', $announcement, null, ['title' => $data['title']]);

        return $this->message('sent', [], 201);
    }

    public function destroyAnnouncement(Announcement $announcement)
    {
        abort_unless($announcement->section_id === null, 403, __('portal.forbidden'));
        AuditLog::record('announcement.deleted', $announcement, $announcement->only(['title']));
        $announcement->delete();

        return $this->message('deleted');
    }
}
