<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreAllocationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'project_id' => ['required', 'integer', 'exists:projects,id'],
            'user_id' => ['required', 'integer', Rule::exists('users', 'id')->where('is_active', true)],
            'allocated_hours_per_week' => ['required', 'numeric', 'gt:0', 'max:60'],
            'start_date' => ['required', 'date'],
            'end_date' => ['required', 'date', 'after_or_equal:start_date'],
            'confirm_override' => ['sometimes', 'boolean'],
            'preview' => ['sometimes', 'boolean'],
        ];
    }

    public function messages(): array
    {
        return [
            'allocated_hours_per_week.gt' => 'Jam alokasi harus lebih besar dari 0.',
            'allocated_hours_per_week.max' => 'Jam alokasi per minggu maksimal 60 jam.',
            'end_date.after_or_equal' => 'Tanggal akhir alokasi tidak boleh lebih awal dari tanggal mulai.',
        ];
    }
}
