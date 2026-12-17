<?php

use App\Services\AttemptClock;
use Illuminate\Support\Facades\Schedule;

// The portal also does this when someone opens the work, so results are right even where no scheduler runs.
Schedule::call(fn (AttemptClock $clock) => $clock->closeExpired())->name('close-expired-attempts')->everyFiveMinutes()->withoutOverlapping();
