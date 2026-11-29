<?php

namespace App\Http\Requests;

use App\Models\Project;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreProjectRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'code' => ['nullable', 'string', 'max:20', 'regex:/^PRJ-\d{3,4}$/', 'unique:projects,code'],
            'name' => ['required', 'string', 'max:150'],
            'client_name' => ['required', 'string', 'max:150'],
            'manager_id' => [
                'nullable',
                'integer',
                Rule::exists('users', 'id')->whereIn('role', ['pm', 'executive']),
            ],
            'budget_hours' => ['required', 'numeric', 'gt:0', 'max:100000'],
            'budget_amount' => ['required', 'numeric', 'min:0', 'max:999999999999'],
            'status' => ['nullable', Rule::in(Project::STATUSES)],
            'start_date' => ['required', 'date'],
            'end_date' => ['required', 'date', 'after_or_equal:start_date'],
        ];
    }

    public function messages(): array
    {
        return [
            'name.required' => 'Nama proyek wajib diisi.',
            'client_name.required' => 'Nama klien wajib diisi.',
            'code.regex' => 'Kode proyek harus berformat PRJ-XXX.',
            'code.unique' => 'Kode proyek sudah dipakai.',
            'manager_id.exists' => 'Penanggung jawab harus pengguna dengan peran PM atau Executive.',
            'budget_hours.gt' => 'Anggaran jam harus lebih besar dari 0.',
            'budget_amount.min' => 'Anggaran biaya tidak boleh negatif.',
            'end_date.after_or_equal' => 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai.',
        ];
    }
}
