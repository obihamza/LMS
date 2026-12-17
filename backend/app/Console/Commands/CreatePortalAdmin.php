<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rules\Password;

class CreatePortalAdmin extends Command
{
    protected $signature = 'lms:create-admin {email} {--name=Administrator}';

    protected $description = 'Create the first Computer Center administrator';

    public function handle(): int
    {
        $data = [
            'email' => $this->argument('email'),
            'name' => $this->option('name'),
            'password' => $this->secret('Password (at least 8 characters, including letters and numbers)'),
        ];
        $validation = Validator::make($data, [
            'email' => 'required|email|max:190|unique:users,email',
            'name' => 'required|string|max:120',
            'password' => ['required', Password::min(8)->letters()->numbers()],
        ]);

        if ($validation->fails()) {
            foreach ($validation->errors()->all() as $error) {
                $this->error($error);
            }

            return self::FAILURE;
        }

        User::create($validation->validated() + [
            'role' => 'admin',
            'status' => 'active',
            'permissions' => User::PERMISSIONS,
        ]);

        $this->info('Computer Center administrator created.');

        return self::SUCCESS;
    }
}
