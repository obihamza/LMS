<?php

use App\Http\Controllers\Admin\AcademicController;
use App\Http\Controllers\Admin\UserController;
use App\Http\Controllers\PortalSessionController;
use App\Http\Middleware\EnsureActive;
use App\Http\Middleware\EnsurePermission;
use App\Models\Course;
use App\Models\Faculty;
use Illuminate\Support\Facades\Route;

Route::prefix('api')->group(function (): void {
    Route::get('csrf-cookie', fn () => response()->noContent());
    Route::get('session', [PortalSessionController::class, 'show']);
    Route::post('login', [PortalSessionController::class, 'store'])->middleware('throttle:10,1');
    Route::post('logout', [PortalSessionController::class, 'destroy']);

    Route::middleware(['auth', EnsureActive::class])->group(function (): void {
        Route::get('departments', fn () => [
            'faculties' => Faculty::with('departments:id,faculty_id,name,name_en')->orderBy('name')->get(['id', 'name', 'name_en']),
        ])->middleware(EnsurePermission::class.':accounts,admins');

        Route::get('catalog', fn () => [
            'courses' => Course::where('status', 'published')->orderBy('code')->get(['id', 'code', 'name', 'name_en']),
        ])->middleware(EnsurePermission::class.':courses,enrollment');

        Route::prefix('admin')->group(function (): void {
            Route::get('dashboard', [AcademicController::class, 'dashboard'])
                ->middleware(EnsurePermission::class.':accounts,admins,courses,enrollment');
            Route::middleware(EnsurePermission::class.':accounts,admins')->group(function (): void {
                Route::get('users', [UserController::class, 'index']);
                Route::post('users', [UserController::class, 'store']);
                Route::put('users/{user}', [UserController::class, 'update']);
                Route::delete('users/{user}', [UserController::class, 'destroy']);
                Route::put('users/{user}/restore', [UserController::class, 'restore']);
                Route::put('users/{user}/status', [UserController::class, 'status']);
            });
            Route::post('users/import', [UserController::class, 'import'])
                ->middleware(EnsurePermission::class.':accounts');

            Route::get('structure', [AcademicController::class, 'structure'])
                ->middleware(EnsurePermission::class.':courses,enrollment');
            Route::middleware(EnsurePermission::class.':courses')->group(function (): void {
                Route::post('faculties', [AcademicController::class, 'saveFaculty']);
                Route::put('faculties/{faculty}', [AcademicController::class, 'saveFaculty']);
                Route::delete('faculties/{faculty}', [AcademicController::class, 'destroyFaculty']);
                Route::post('departments', [AcademicController::class, 'saveDepartment']);
                Route::put('departments/{department}', [AcademicController::class, 'saveDepartment']);
                Route::delete('departments/{department}', [AcademicController::class, 'destroyDepartment']);
                Route::post('terms', [AcademicController::class, 'saveTerm']);
                Route::put('terms/{term}', [AcademicController::class, 'saveTerm']);
                Route::get('courses', [AcademicController::class, 'courses']);
                Route::post('courses', [AcademicController::class, 'saveCourse']);
                Route::put('courses/{course}', [AcademicController::class, 'saveCourse']);
            });

            Route::middleware(EnsurePermission::class.':enrollment')->group(function (): void {
                Route::get('sections', [AcademicController::class, 'sections']);
                Route::post('sections', [AcademicController::class, 'saveSection']);
                Route::put('sections/{section}', [AcademicController::class, 'saveSection']);
                Route::get('sections/{section}/enrollments', [AcademicController::class, 'enrollments']);
                Route::post('sections/{section}/enrollments', [AcademicController::class, 'enroll']);
                Route::put('enrollments/{enrollment}/withdraw', [AcademicController::class, 'withdraw']);
            });
        });
    });
});
