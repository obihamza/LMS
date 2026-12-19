<?php

namespace App\Http\Controllers;

use App\Models\Section;
use App\Services\AcademicRecord;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class SectionBoardController extends Controller
{
    public function index(Request $request, Section $section, AcademicRecord $records)
    {
        $user = $request->user();
        abort_unless($user->can('manage', $section) || $user->can('learn', $section), 403);

        $query = DB::table('section_posts')->where('section_id', $section->id);
        $questions = (clone $query)->whereNull('parent_id')->latest('id')->limit(50)->pluck('id');
        $posts = $query->where(fn ($q) => $q->whereIn('section_posts.id', $questions)->orWhereIn('parent_id', $questions))
            ->join('users', 'users.id', '=', 'author_id')
            ->orderBy('section_posts.id')
            ->get(['section_posts.id', 'body', 'parent_id', 'users.name', 'users.role', 'section_posts.created_at']);

        $students = $section->enrollments()->where('status', '!=', 'withdrawn')->pluck('student_id');
        $scores = $records->progress($section)->only($students->all());
        $mine = $scores->get($user->id, 0);
        return [
            'posts' => $posts,
            'writable' => $user->can('manage', $section) || $user->can('participate', $section),
            'progress' => $user->isStudent() ? $mine : null,
            'rank' => $user->isStudent() && $mine && $students->count() >= 3 ? 1 + $scores->filter(fn ($n) => $n > $mine)->count() : null,
            'leaders' => $students->count() >= 3 ? $scores->sortDesc()->take(3)->values() : [],
        ];
    }

    public function store(Request $request, Section $section)
    {
        $user = $request->user();
        abort_unless($user->can('manage', $section) || $user->can('participate', $section), 403);
        $data = $request->validate(['body' => 'required|string|max:1500', 'parent_id' => 'nullable|integer']);
        if (isset($data['parent_id'])) {
            abort_unless(DB::table('section_posts')->where('section_id', $section->id)
                ->whereNull('parent_id')->where('id', $data['parent_id'])->exists(), 404);
        }
        $id = DB::table('section_posts')->insertGetId($data + ['author_id' => $user->id, 'section_id' => $section->id]);

        return response()->json(['id' => $id], 201);
    }
}
