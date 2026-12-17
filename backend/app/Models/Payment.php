<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Payment extends Model
{
    protected $fillable = ['student_id', 'section_id', 'amount', 'currency', 'provider', 'status', 'reference', 'checkout_url', 'expires_at', 'paid_at', 'refunded_at'];

    protected $hidden = ['reference', 'checkout_url'];

    protected $casts = ['amount' => 'float', 'expires_at' => 'datetime', 'paid_at' => 'datetime', 'refunded_at' => 'datetime'];

    public function student(): BelongsTo
    {
        return $this->belongsTo(User::class, 'student_id');
    }

    public function section(): BelongsTo
    {
        return $this->belongsTo(Section::class);
    }
}
