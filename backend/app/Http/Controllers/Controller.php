<?php

namespace App\Http\Controllers;

use Illuminate\Foundation\Auth\Access\AuthorizesRequests;

abstract class Controller
{
    use AuthorizesRequests;

    protected function message(string $key, array $extra = [], int $status = 200)
    {
        return response()->json(['message' => __("portal.$key")] + $extra, $status);
    }
}
