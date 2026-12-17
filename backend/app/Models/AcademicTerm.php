<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class AcademicTerm extends Model
{
    protected $fillable = ['name', 'name_en', 'starts_on', 'ends_on', 'is_current', 'enrollment_open'];

    protected $casts = [
        'starts_on' => 'date:Y-m-d', 'ends_on' => 'date:Y-m-d', 'is_current' => 'boolean',
        'enrollment_open' => 'boolean',
    ];

    public static function current(): ?self
    {
        return static::where('is_current', true)->first();
    }

    public function sections(): HasMany
    {
        return $this->hasMany(Section::class);
    }
}
