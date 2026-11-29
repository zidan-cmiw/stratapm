<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreTimesheetRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'task_id' => ['required', 'integer', 'exists:tasks,id'],
            'work_date' => ['required', 'date', 'before_or_equal:today'],
            'hours_logged' => ['required', 'numeric', 'min:0.5', 'max:16'],
            'work_notes' => ['nullable', 'string', 'max:1000'],
            'status' => ['nullable', Rule::in(['draft', 'submitted'])],
            'submit' => ['sometimes', 'boolean'],
        ];
    }

    public function messages(): array
    {
        return [
            'task_id.required' => 'Pilih task yang dikerjakan.',
            'work_date.before_or_equal' => 'Tanggal kerja tidak boleh melewati hari ini.',
            'hours_logged.min' => 'Durasi minimal 0,5 jam per entri.',
            'hours_logged.max' => 'Durasi maksimal 16 jam per entri.',
        ];
    }
}
