<?php

namespace App\Http\Requests;

use App\Models\Milestone;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreMilestoneRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:150'],
            'due_date' => ['required', 'date'],
            'status' => ['nullable', Rule::in(['pending', 'in_progress', 'completed'])],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:999'],
        ];
    }

    public function messages(): array
    {
        return [
            'title.required' => 'Judul milestone wajib diisi.',
            'due_date.required' => 'Tanggal target milestone wajib diisi.',
        ];
    }
}
