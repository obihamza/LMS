<?php

namespace App\Http\Controllers;

use Illuminate\Foundation\Auth\Access\AuthorizesRequests;
use Illuminate\Http\Request;

abstract class Controller
{
    use AuthorizesRequests;

    protected function pageSize(Request $request, int $default): int
    {
        $request->validate(['per_page' => 'sometimes|integer|in:10,15,20,25,50']);

        return $request->integer('per_page', $default);
    }

    protected function message(string $key, array $extra = [], int $status = 200)
    {
        return response()->json(['message' => __("portal.$key")] + $extra, $status);
    }
}
