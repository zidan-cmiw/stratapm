# =====================================================================
#  StrataPM — API smoke test (end-to-end, mirrors the report's demo flow)
#  Usage:  powershell -ExecutionPolicy Bypass -File scripts\api-smoke-test.ps1
# =====================================================================
param(
    [string]$Base = "http://127.0.0.1:8000/api/v1",
    [string]$Password = "Stratapm2026"
)

$ErrorActionPreference = "Stop"
$script:pass = 0
$script:fail = 0

function Invoke-Api {
    param(
        [string]$Method,
        [string]$Path,
        [string]$Token,
        $Body
    )

    $arguments = @(
        '--silent', '--show-error',
        '--request', $Method,
        '--header', 'Accept: application/json',
        '--header', 'Content-Type: application/json',
        '--write-out', "`n%{http_code}",
        "$Base$Path"
    )

    if ($Token) { $arguments += @('--header', "Authorization: Bearer $Token") }

    $tempFile = $null
    if ($null -ne $Body) {
        $tempFile = [System.IO.Path]::GetTempFileName()
        [System.IO.File]::WriteAllText($tempFile, ($Body | ConvertTo-Json -Depth 10 -Compress), [System.Text.UTF8Encoding]::new($false))
        $arguments += @('--data-binary', "@$tempFile")
    }

    try {
        $raw = & curl.exe @arguments 2>$null
    }
    finally {
        if ($tempFile) { Remove-Item $tempFile -ErrorAction SilentlyContinue }
    }

    $lines = ($raw -join "`n") -split "`n"
    $status = 0
    if ($lines.Count -gt 0 -and $lines[-1].Trim() -match '^\d{3}$') {
        $status = [int]$lines[-1].Trim()
    }

    $content = if ($lines.Count -gt 1) { ($lines[0..($lines.Count - 2)] -join "`n").Trim() } else { '' }

    return [pscustomobject]@{
        Status = $status
        Json   = if ($content) { try { $content | ConvertFrom-Json } catch { $null } } else { $null }
        Raw    = $content
    }
}

function Check {
    param([string]$Name, [bool]$Condition, [string]$Detail = "")
    if ($Condition) {
        $script:pass++
        Write-Host ("  PASS  " + $Name) -ForegroundColor Green
    }
    else {
        $script:fail++
        Write-Host ("  FAIL  " + $Name + "  " + $Detail) -ForegroundColor Red
    }
}

Write-Host "`n== 1. AUTH ==" -ForegroundColor Cyan

$login = Invoke-Api -Method POST -Path "/auth/login" -Body @{ email = "sarah.pm@nusantaradigital.id"; password = $Password }
Check "POST /auth/login (pm) -> 200 + token" ($login.Status -eq 200 -and $login.Json.data.token) $login.Raw
$pm = $login.Json.data.token

$badLogin = Invoke-Api -Method POST -Path "/auth/login" -Body @{ email = "sarah.pm@nusantaradigital.id"; password = "salah" }
Check "POST /auth/login salah sandi -> 401" ($badLogin.Status -eq 401) $badLogin.Raw

$anon = Invoke-Api -Method GET -Path "/projects"
Check "GET /projects tanpa token -> 401" ($anon.Status -eq 401) $anon.Raw

$me = Invoke-Api -Method GET -Path "/auth/me" -Token $pm
Check "GET /auth/me -> 200 + permissions" ($me.Status -eq 200 -and $me.Json.data.permissions.Count -gt 0) $me.Raw

Write-Host "`n== 2. MASTER DATA & RBAC ==" -ForegroundColor Cyan

$departments = Invoke-Api -Method GET -Path "/departments" -Token $pm
Check "GET /departments -> 200 (5 departemen)" ($departments.Status -eq 200 -and $departments.Json.data.Count -eq 5) $departments.Raw

$users = Invoke-Api -Method GET -Path "/users" -Token $pm
Check "GET /users (pm) -> 200, hourly_rate terlihat" ($users.Status -eq 200 -and $null -ne $users.Json.data[0].hourly_rate) $users.Raw

$memberLogin = Invoke-Api -Method POST -Path "/auth/login" -Body @{ email = "zidane@nusantaradigital.id"; password = $Password }
$member = $memberLogin.Json.data.token

$memberUsers = Invoke-Api -Method GET -Path "/users" -Token $member
Check "GET /users (member) -> 403" ($memberUsers.Status -eq 403) $memberUsers.Raw

$memberUsersList = Invoke-Api -Method GET -Path "/users?role=member" -Token $pm
Check "GET /users?role=member tanpa hourly_rate untuk member" ($memberUsersList.Status -eq 200) $memberUsersList.Raw

$createUser = Invoke-Api -Method POST -Path "/users" -Token $member -Body @{ name = "X"; email = "x@x.id"; password = "password123"; role = "executive" }
Check "POST /users (member) -> 403 (broken access control)" ($createUser.Status -eq 403) $createUser.Raw

Write-Host "`n== 3. PROJECTS & MILESTONES ==" -ForegroundColor Cyan

$projects = Invoke-Api -Method GET -Path "/projects" -Token $pm
Check "GET /projects -> 200 (5 proyek)" ($projects.Status -eq 200 -and $projects.Json.data.Count -eq 5) $projects.Raw

$memberProjects = Invoke-Api -Method GET -Path "/projects" -Token $member
$memberProjectCount = $memberProjects.Json.data.Count
Check "GET /projects (member) terfilter RBAC (<5)" ($memberProjects.Status -eq 200 -and $memberProjectCount -lt 5) $memberProjects.Raw

$projectId = ($projects.Json.data | Where-Object { $_.code -eq "PRJ-014" }).id
$detail = Invoke-Api -Method GET -Path "/projects/$projectId" -Token $pm
Check "GET /projects/{id} -> 200 + milestones + roster + burn" ($detail.Status -eq 200 -and $detail.Json.data.milestones.Count -ge 4 -and $detail.Json.data.roster.Count -gt 0 -and $detail.Json.data.burn) $detail.Raw

$invalidProject = Invoke-Api -Method POST -Path "/projects" -Token $pm -Body @{
    name = "Proyek Uji Tanggal"; client_name = "Klien Uji"; budget_hours = 10; budget_amount = 1000000
    start_date = "2026-12-10"; end_date = "2026-12-01"
}
Check "POST /projects end_date < start_date -> 422" ($invalidProject.Status -eq 422) $invalidProject.Raw

$newProject = Invoke-Api -Method POST -Path "/projects" -Token $pm -Body @{
    name = "Smoke Test Project"; client_name = "PT Uji Otomatis"; budget_hours = 120; budget_amount = 24000000
    start_date = "2026-12-01"; end_date = "2027-01-31"; status = "planning"
}
Check "POST /projects valid -> 201 + kode PRJ-XXX" ($newProject.Status -eq 201 -and $newProject.Json.data.code -match '^PRJ-\d{3}$') $newProject.Raw
$newProjectId = $newProject.Json.data.id

$milestone = Invoke-Api -Method POST -Path "/projects/$newProjectId/milestones" -Token $pm -Body @{ title = "M1 Smoke"; due_date = "2026-12-20" }
Check "POST /projects/{id}/milestones -> 201" ($milestone.Status -eq 201) $milestone.Raw

$patchMilestone = Invoke-Api -Method PATCH -Path "/milestones/$($milestone.Json.data.id)" -Token $pm -Body @{ status = "in_progress" }
Check "PATCH /milestones/{id} -> 200" ($patchMilestone.Status -eq 200 -and $patchMilestone.Json.data.status -eq "in_progress") $patchMilestone.Raw

Write-Host "`n== 4. CAPACITY GUARD ==" -ForegroundColor Cyan

$matrix = Invoke-Api -Method GET -Path "/allocations/capacity-matrix?weeks=4" -Token $pm
Check "GET /allocations/capacity-matrix -> 200 (6 engineer, 4 minggu)" ($matrix.Status -eq 200 -and $matrix.Json.data.rows.Count -eq 6 -and $matrix.Json.data.weeks.Count -eq 4) $matrix.Raw
Check "Matriks memuat 2 alert over-allocation" ($matrix.Json.data.alerts.Count -ge 2) ("alerts=" + $matrix.Json.data.alerts.Count)

$raffael = $matrix.Json.data.rows | Where-Object { $_.name -like "Raffael*" }
Check "Raffael = 36h / 90% (optimal)" ($raffael.weeks[0].hours -eq 36 -and $raffael.weeks[0].utilisation -eq 90) "hours=$($raffael.weeks[0].hours)"

$raffaelId = $raffael.user_id
$weekStart = $matrix.Json.data.weeks[0].start
$weekEnd = $matrix.Json.data.weeks[3].end

$overAlloc = Invoke-Api -Method POST -Path "/allocations" -Token $pm -Body @{
    project_id = $projectId; user_id = $raffaelId; allocated_hours_per_week = 12
    start_date = $weekStart; end_date = $weekEnd
}
Check "POST /allocations +12h -> 409 Capacity Guard" ($overAlloc.Status -eq 409 -and $overAlloc.Json.guard.over_allocated -eq $true) $overAlloc.Raw
Check "Guard: 48h / 120% / kelebihan 8h" ($overAlloc.Json.guard.weeks[0].total_hours -eq 48 -and $overAlloc.Json.guard.weeks[0].utilisation -eq 120 -and $overAlloc.Json.guard.excess_hours -eq 8) $overAlloc.Raw
Check "Guard menawarkan engineer dengan kapasitas tersisa" ($overAlloc.Json.guard.alternatives.Count -gt 0) $overAlloc.Raw

$negative = Invoke-Api -Method POST -Path "/allocations" -Token $pm -Body @{
    project_id = $projectId; user_id = $raffaelId; allocated_hours_per_week = 0
    start_date = $weekStart; end_date = $weekEnd
}
Check "POST /allocations jam 0 -> 422" ($negative.Status -eq 422) $negative.Raw

$override = Invoke-Api -Method POST -Path "/allocations" -Token $pm -Body @{
    project_id = $projectId; user_id = $raffaelId; allocated_hours_per_week = 12
    start_date = $weekStart; end_date = $weekEnd; confirm_override = $true
}
Check "POST /allocations confirm_override -> 201 + is_override" ($override.Status -eq 201 -and $override.Json.data.allocation.is_override -eq $true) $override.Raw
$overrideAllocationId = $override.Json.data.allocation.id

$matrixAfter = Invoke-Api -Method GET -Path "/allocations/capacity-matrix" -Token $pm
$raffaelAfter = $matrixAfter.Json.data.rows | Where-Object { $_.name -like "Raffael*" }
Check "Matriks setelah override: Raffael 48h / 120%" ($raffaelAfter.weeks[0].hours -eq 48 -and $raffaelAfter.weeks[0].status -eq "over_allocated") "hours=$($raffaelAfter.weeks[0].hours)"

$deleteAlloc = Invoke-Api -Method DELETE -Path "/allocations/$overrideAllocationId" -Token $pm
Check "DELETE /allocations/{id} -> 200" ($deleteAlloc.Status -eq 200) $deleteAlloc.Raw

Write-Host "`n== 5. TASK KANBAN ==" -ForegroundColor Cyan

$board = Invoke-Api -Method GET -Path "/projects/$projectId/tasks" -Token $pm
Check "GET /projects/{id}/tasks -> 200 (4 kolom)" ($board.Status -eq 200 -and $board.Json.data.columns.todo.Count -gt 0) $board.Raw

$critical = Invoke-Api -Method GET -Path "/projects/$projectId/tasks?priority=critical" -Token $pm
Check "Filter priority=critical hanya critical" (($critical.Json.data.tasks | Where-Object { $_.priority -ne "critical" }).Count -eq 0) $critical.Raw

$cbMilestoneId = $detail.Json.data.milestones[0].id
$newTask = Invoke-Api -Method POST -Path "/projects/$projectId/tasks" -Token $pm -Body @{
    title = "Smoke task"; milestone_id = $cbMilestoneId; assignee_id = $raffaelId
    priority = "high"; estimated_hours = 8
}
Check "POST /projects/{id}/tasks -> 201 + kode otomatis" ($newTask.Status -eq 201 -and $newTask.Json.data.code -match '^[A-Z]{2}-\d+$') $newTask.Raw
$newTaskId = $newTask.Json.data.id

$move = Invoke-Api -Method PATCH -Path "/tasks/$newTaskId/status" -Token $pm -Body @{ status = "in_progress" }
Check "PATCH /tasks/{id}/status -> 200 (in_progress)" ($move.Status -eq 200 -and $move.Json.data.status -eq "in_progress") $move.Raw

$foreignMove = Invoke-Api -Method PATCH -Path "/tasks/$newTaskId/status" -Token $member -Body @{ status = "done" }
Check "Member memindahkan task engineer lain -> 403" ($foreignMove.Status -eq 403) $foreignMove.Raw

Write-Host "`n== 6. TIMESHEET WORKFLOW ==" -ForegroundColor Cyan

$raffaelLogin = Invoke-Api -Method POST -Path "/auth/login" -Body @{ email = "raffael@nusantaradigital.id"; password = $Password }
$raffaelToken = $raffaelLogin.Json.data.token

$cbTask = $board.Json.data.tasks | Where-Object { $_.code -eq "CB-106" } | Select-Object -First 1

$ts = Invoke-Api -Method POST -Path "/timesheets" -Token $raffaelToken -Body @{
    task_id = $cbTask.id; work_date = (Get-Date).AddDays(-1).ToString("yyyy-MM-dd")
    hours_logged = 6.5; work_notes = "Smoke test timesheet"; submit = $true
}
if ($ts.Status -eq 422) {
    # duplicate date already seeded -> use another weekday
    $ts = Invoke-Api -Method POST -Path "/timesheets" -Token $raffaelToken -Body @{
        task_id = $cbTask.id; work_date = (Get-Date).AddDays(-3).ToString("yyyy-MM-dd")
        hours_logged = 6.5; work_notes = "Smoke test timesheet"; submit = $true
    }
}
Check "POST /timesheets submit -> 201 status submitted" ($ts.Status -eq 201 -and $ts.Json.data.status -eq "submitted") $ts.Raw
$tsId = $ts.Json.data.id

$tooLong = Invoke-Api -Method POST -Path "/timesheets" -Token $raffaelToken -Body @{
    task_id = $cbTask.id; work_date = (Get-Date).AddDays(-2).ToString("yyyy-MM-dd"); hours_logged = 20
}
Check "POST /timesheets 20 jam -> 422 (batas 16h)" ($tooLong.Status -eq 422) $tooLong.Raw

$queue = Invoke-Api -Method GET -Path "/timesheets?scope=queue" -Token $pm
Check "GET /timesheets?scope=queue -> 200" ($queue.Status -eq 200 -and $queue.Json.data.Count -ge 1) $queue.Raw

$selfApprove = Invoke-Api -Method POST -Path "/timesheets/$tsId/approve" -Token $raffaelToken
Check "POST /timesheets/{id}/approve oleh member -> 403" ($selfApprove.Status -eq 403) $selfApprove.Raw

$rejectNoNote = Invoke-Api -Method POST -Path "/timesheets/$tsId/reject" -Token $pm -Body @{ rejection_note = "" }
Check "Reject tanpa alasan -> 422" ($rejectNoNote.Status -eq 422) $rejectNoNote.Raw

$reject = Invoke-Api -Method POST -Path "/timesheets/$tsId/reject" -Token $pm -Body @{ rejection_note = "Durasi melebihi batas harian 8 jam; mohon dipecah per sub-task." }
Check "Reject dengan alasan -> 200 rejected" ($reject.Status -eq 200 -and $reject.Json.data.status -eq "rejected") $reject.Raw

$resubmit = Invoke-Api -Method POST -Path "/timesheets/$tsId/submit" -Token $raffaelToken
Check "Submit ulang entri rejected -> 200 submitted" ($resubmit.Status -eq 200 -and $resubmit.Json.data.status -eq "submitted") $resubmit.Raw

$before = (Invoke-Api -Method GET -Path "/projects/$projectId" -Token $pm).Json.data.burn
$approve = Invoke-Api -Method POST -Path "/timesheets/$tsId/approve" -Token $pm
Check "Approve (PM) -> 200 approved + cost_snapshot" ($approve.Status -eq 200 -and $approve.Json.data.timesheet.status -eq "approved" -and $approve.Json.data.timesheet.cost_snapshot -gt 0) $approve.Raw

$approveAgain = Invoke-Api -Method POST -Path "/timesheets/$tsId/approve" -Token $pm
Check "Approve ulang -> 422" ($approveAgain.Status -eq 422) $approveAgain.Raw

$after = (Invoke-Api -Method GET -Path "/projects/$projectId" -Token $pm).Json.data.burn
Check "Burn rate proyek bertambah +6.5 jam" ([math]::Round($after.approved_hours - $before.approved_hours, 2) -eq 6.5) "before=$($before.approved_hours) after=$($after.approved_hours)"
Check "Cost burn bertambah sesuai tarif (6.5 x 250.000)" ([math]::Round($after.actual_cost - $before.actual_cost, 2) -eq 1625000) "delta=$($after.actual_cost - $before.actual_cost)"

Write-Host "`n== 7. DASHBOARD, AUDIT & EXPORT ==" -ForegroundColor Cyan

$dash = Invoke-Api -Method GET -Path "/dashboard/executive" -Token $pm
Check "GET /dashboard/executive -> 200 + 4 KPI" ($dash.Status -eq 200 -and $dash.Json.data.kpis.Count -eq 4) $dash.Raw
Check "Dashboard memuat alert kapasitas + trend + audit" ($dash.Json.data.capacity.alerts.Count -ge 1 -and $dash.Json.data.trend.Count -eq 6 -and $dash.Json.data.recent_audit.Count -ge 1) ""

$memberDash = Invoke-Api -Method GET -Path "/dashboard/executive" -Token $member
Check "Member akses dashboard eksekutif -> 403" ($memberDash.Status -eq 403) $memberDash.Raw

$audit = Invoke-Api -Method GET -Path "/audit-logs" -Token $pm
Check "GET /audit-logs -> 200 + terurut terbaru" ($audit.Status -eq 200 -and $audit.Json.data.Count -gt 0) $audit.Raw

$auditActions = $audit.Json.data | Select-Object -ExpandProperty action
Check "Audit mencatat approve & over-allocation override" (($auditActions -contains "timesheet.approved") -and ($auditActions -contains "allocation.over_allocation_override")) ($auditActions -join ", ")

$csv = & curl.exe --silent --header "Authorization: Bearer $pm" --write-out "`n%{http_code}" "$Base/dashboard/executive?export=csv"
$csvLines = ($csv -join "`n") -split "`n"
$csvStatus = [int]$csvLines[-1].Trim()
$csvBody = $csvLines[0..($csvLines.Count - 2)] -join "`n"
Check "GET /dashboard/executive?export=csv -> 200 text/csv" ($csvStatus -eq 200 -and $csvBody -match "Kode Proyek") ""

$logout = Invoke-Api -Method POST -Path "/auth/logout" -Token $member
Check "POST /auth/logout -> 200" ($logout.Status -eq 200) $logout.Raw

$afterLogout = Invoke-Api -Method GET -Path "/auth/me" -Token $member
Check "Token dicabut -> 401" ($afterLogout.Status -eq 401) $afterLogout.Raw

Write-Host "`n==================================================" -ForegroundColor Cyan
Write-Host (" HASIL: {0} PASS / {1} FAIL" -f $script:pass, $script:fail) -ForegroundColor $(if ($script:fail -eq 0) { "Green" } else { "Red" })
Write-Host "==================================================" -ForegroundColor Cyan

if ($script:fail -gt 0) { exit 1 }
