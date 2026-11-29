<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\CreatesOrganisation;
use Tests\TestCase;

class AuthRbacTest extends TestCase
{
    use CreatesOrganisation, RefreshDatabase;

    public function test_login_returns_sanctum_token_for_valid_credentials(): void
    {
        $user = $this->makePm(['email' => 'sarah.pm@nusantaradigital.id']);

        $response = $this->postJson('/api/v1/auth/login', [
            'email' => 'sarah.pm@nusantaradigital.id',
            'password' => 'password123',
        ]);

        $response->assertOk()
            ->assertJsonPath('data.user.role', 'pm')
            ->assertJsonStructure(['data' => ['token', 'token_type', 'user' => ['id', 'email'], 'permissions']]);

        $this->assertDatabaseHas('personal_access_tokens', ['tokenable_id' => $user->id]);
    }

    public function test_login_rejects_wrong_password_with_401(): void
    {
        $this->makePm(['email' => 'pm@test.id']);

        $this->postJson('/api/v1/auth/login', [
            'email' => 'pm@test.id',
            'password' => 'not-the-password',
        ])->assertStatus(401);
    }

    public function test_protected_endpoint_requires_a_bearer_token(): void
    {
        $this->getJson('/api/v1/projects')->assertStatus(401);
    }

    public function test_member_cannot_read_the_user_directory_or_the_executive_dashboard(): void
    {
        $member = $this->makeUser('member');

        $this->actingAs($member, 'sanctum')->getJson('/api/v1/users')->assertStatus(403);
        $this->actingAs($member, 'sanctum')->getJson('/api/v1/dashboard/executive')->assertStatus(403);
        $this->actingAs($member, 'sanctum')->getJson('/api/v1/audit-logs')->assertStatus(403);
    }

    public function test_pm_cannot_create_users_but_executive_can(): void
    {
        $pm = $this->makePm();
        $executive = $this->makeUser('executive', ['department_code' => 'OPS']);

        $payload = [
            'name' => 'Engineer Baru',
            'email' => 'engineer.baru@nusantaradigital.id',
            'password' => 'rahasia123',
            'role' => 'member',
            'weekly_capacity_hours' => 40,
            'hourly_rate' => 210000,
        ];

        $this->actingAs($pm, 'sanctum')->postJson('/api/v1/users', $payload)->assertStatus(403);
        $this->actingAs($executive, 'sanctum')->postJson('/api/v1/users', $payload)
            ->assertStatus(201)
            ->assertJsonPath('data.role', 'member');
    }

    public function test_hourly_rate_is_never_serialised_for_a_member_request(): void
    {
        $member = $this->makeUser('member', ['hourly_rate' => 250000]);

        $this->actingAs($member, 'sanctum')->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonMissingPath('data.user.hourly_rate');
    }

    public function test_logout_revokes_the_current_token(): void
    {
        $member = $this->makeUser('member');
        $token = $member->createToken('test', ['member'])->plainTextToken;

        $this->assertDatabaseCount('personal_access_tokens', 1);

        $this->withHeader('Authorization', 'Bearer '.$token)->postJson('/api/v1/auth/logout')->assertOk();

        // The token row is gone, so a later request with the same string cannot resolve.
        $this->assertDatabaseCount('personal_access_tokens', 0);
    }
}
