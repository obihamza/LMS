<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AiInteraction extends Model
{
    protected $fillable = ['user_id', 'section_id', 'type', 'input', 'output', 'status'];

    protected $casts = ['output' => 'array'];
}
