<?php

namespace App\Http\Requests;

use App\Models\Project;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateProjectRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $projectId = $this->route('project')?->id ?? $this->route('project');

        return [
            'code' => ['sometimes', 'string', 'max:20', 'regex:/^PRJ-\d{3,4}$/', Rule::unique('projects', 'code')->ignore($projectId)],
            'name' => ['sometimes', 'string', 'max:150'],
            'client_name' => ['sometimes', 'string', 'max:150'],
            'manager_id' => ['sometimes', 'integer', Rule::exists('users', 'id')->whereIn('role', ['pm', 'executive'])],
            'budget_hours' => ['sometimes', 'numeric', 'gt:0', 'max:100000'],
            'budget_amount' => ['sometimes', 'numeric', 'min:0', 'max:999999999999'],
            'status' => ['sometimes', Rule::in(Project::STATUSES)],
            'start_date' => ['sometimes', 'date'],
            'end_date' => ['sometimes', 'date', 'after_or_equal:start_date'],
        ];
    }

    public function messages(): array
    {
        return [
            'end_date.after_or_equal' => 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai.',
            'budget_hours.gt' => 'Anggaran jam harus lebih besar dari 0.',
        ];
    }
}
