<?php

namespace App\Http\Controllers\Instructor;

use App\Http\Controllers\Controller;
use App\Models\Lesson;
use App\Models\Module;
use App\Models\Section;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class ContentController extends Controller
{
    public function storeModule(Request $request, Section $section)
    {
        $this->authorize('manage', $section);
        $data = $request->validate(['title' => 'required|string|max:190']);
        $module = $section->modules()->create($data + ['position' => ($section->modules()->max('position') ?? 0) + 1]);

        return $this->message('saved', ['module' => $module], 201);
    }

    public function updateModule(Request $request, Module $module)
    {
        $this->authorize('manage', $module->section);
        $module->update($request->validate(['title' => 'required|string|max:190', 'position' => 'nullable|integer|min:1']));

        return $this->message('saved');
    }

    public function destroyModule(Module $module)
    {
        $this->authorize('manage', $module->section);
        abort_if($module->lessons()->exists(), 422, __('portal.in_use'));
        $module->delete();

        return $this->message('deleted');
    }

    public function saveLesson(Request $request, Module $module)
    {
        $this->authorize('manage', $module->section);

        return $this->persist($request, new Lesson(['module_id' => $module->id, 'position' => ($module->lessons()->max('position') ?? 0) + 1]));
    }

    public function updateLesson(Request $request, Lesson $lesson)
    {
        $this->authorize('manage', $lesson->module->section);

        return $this->persist($request, $lesson);
    }

    public function destroyLesson(Lesson $lesson)
    {
        $this->authorize('manage', $lesson->module->section);
        $this->removeFile($lesson);
        $lesson->delete();

        return $this->message('deleted');
    }

    private function persist(Request $request, Lesson $lesson)
    {
        $data = $request->validate([
            'title' => 'required|string|max:190', 'type' => 'required|in:video,reading,file', 'body' => 'required_if:type,reading|nullable|string|max:60000',
            'url' => ['nullable', 'url:https', 'max:500'], 'duration_minutes' => 'required|integer|between:1,600', 'is_preview' => 'nullable|boolean',
            'file' => 'nullable|file|max:35840|mimes:'.($request->input('type') === 'video' ? 'mp4,webm' : 'pdf,doc,docx,ppt,pptx,xls,xlsx,zip,txt,png,jpg,jpeg'),
        ]);
        abort_if($data['type'] === 'file' && ! $request->hasFile('file') && ! $lesson->file_path, 422, __('validation.file'));
        abort_if($data['type'] === 'video' && ! $request->hasFile('file') && ! $lesson->file_path && blank($data['url'] ?? null), 422, __('validation.file'));

        $lesson->fill(collect($data)->except('file', 'is_preview')->all());
        $lesson->is_preview = $data['type'] === 'video' && $request->boolean('is_preview');
        if ($file = $request->file('file')) {
            $this->removeFile($lesson);
            $lesson->fill(['file_path' => $file->store('lessons'), 'file_name' => $file->getClientOriginalName()]);
        }
        $lesson->save();

        return $this->message('saved', ['lesson' => $lesson]);
    }

    /** A file may be shared by several lessons, so it goes only with its last user. */
    private function removeFile(Lesson $lesson): void
    {
        if ($lesson->file_path && Lesson::where('file_path', $lesson->file_path)->count() <= 1) {
            Storage::delete($lesson->file_path);
        }
    }
}
