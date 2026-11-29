<?php

namespace App\Http\Requests;

use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreUserRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:150', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8', 'max:72'],
            'role' => ['required', Rule::in(User::ROLES)],
            'department_id' => ['nullable', 'integer', 'exists:departments,id'],
            'weekly_capacity_hours' => ['nullable', 'numeric', 'gt:0', 'max:80'],
            'hourly_rate' => ['nullable', 'numeric', 'min:0', 'max:10000000'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }

    public function messages(): array
    {
        return [
            'name.required' => 'Nama pengguna wajib diisi.',
            'email.unique' => 'Email tersebut sudah terdaftar.',
            'password.min' => 'Kata sandi minimal 8 karakter.',
            'role.in' => 'Peran harus salah satu dari: executive, pm, member.',
            'weekly_capacity_hours.gt' => 'Kapasitas mingguan harus lebih besar dari 0 jam.',
            'hourly_rate.min' => 'Tarif per jam tidak boleh negatif.',
        ];
    }
}
