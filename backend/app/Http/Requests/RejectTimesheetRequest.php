<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class RejectTimesheetRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'rejection_note' => ['required', 'string', 'min:10', 'max:500'],
        ];
    }

    public function messages(): array
    {
        return [
            'rejection_note.required' => 'Alasan penolakan wajib diisi agar member dapat memperbaiki entrinya.',
            'rejection_note.min' => 'Alasan penolakan minimal 10 karakter.',
        ];
    }
}
