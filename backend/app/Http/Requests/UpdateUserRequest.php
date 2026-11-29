<?php

namespace App\Http\Requests;

use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateUserRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $userId = $this->route('user')?->id ?? $this->route('user');

        return [
            'name' => ['sometimes', 'string', 'max:120'],
            'email' => ['sometimes', 'email', 'max:150', Rule::unique('users', 'email')->ignore($userId)],
            'password' => ['sometimes', 'string', 'min:8', 'max:72'],
            'role' => ['sometimes', Rule::in(User::ROLES)],
            'department_id' => ['sometimes', 'nullable', 'integer', 'exists:departments,id'],
            'weekly_capacity_hours' => ['sometimes', 'numeric', 'gt:0', 'max:80'],
            'hourly_rate' => ['sometimes', 'numeric', 'min:0', 'max:10000000'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }

    public function messages(): array
    {
        return [
            'weekly_capacity_hours.gt' => 'Kapasitas mingguan harus lebih besar dari 0 jam.',
            'hourly_rate.min' => 'Tarif per jam tidak boleh negatif.',
        ];
    }
}
