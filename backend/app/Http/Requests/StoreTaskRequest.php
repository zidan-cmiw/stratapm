<?php

namespace App\Http\Requests;

use App\Models\Task;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreTaskRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:200'],
            'milestone_id' => ['nullable', 'integer', 'exists:milestones,id'],
            'assignee_id' => ['nullable', 'integer', Rule::exists('users', 'id')->whereIn('role', ['member', 'pm'])],
            'priority' => ['nullable', Rule::in(Task::PRIORITIES)],
            'status' => ['nullable', Rule::in(Task::STATUSES)],
            'estimated_hours' => ['required', 'numeric', 'gt:0', 'max:200'],
            'due_date' => ['nullable', 'date'],
        ];
    }

    public function messages(): array
    {
        return [
            'title.required' => 'Judul task wajib diisi.',
            'estimated_hours.gt' => 'Estimasi jam harus lebih besar dari 0.',
            'priority.in' => 'Prioritas harus low, medium, high, atau critical.',
        ];
    }
}
