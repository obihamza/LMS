<?php

use App\Http\Middleware\PortalLocale;
use Illuminate\Support\Facades\Route;

Route::middleware(PortalLocale::class)->group(__DIR__.'/day1.php');

Route::get('/', function () {
    return view('welcome');
});
