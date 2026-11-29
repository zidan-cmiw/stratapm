import { useMemo, useState } from 'react'
import { Building2, CircleAlert, Pencil, Plus, RefreshCw, Search, Users2 } from 'lucide-react'
import { api, ApiError, errorMessage } from '../lib/api'
import { useQuery } from '../lib/useQuery'
import { useToast } from '../lib/toast'
import type { Department, Role, User } from '../lib/types'
import { formatIDR, ROLE_LABEL } from '../lib/format'
import { cx } from '../lib/cx'
import { Avatar, Badge, Button, EmptyState, IconButton, Panel, PanelHeader, SkeletonBlock } from '../components/ui/core'
import { Field, FormGrid, Input, Select, Toggle } from '../components/ui/form'
import { Modal } from '../components/ui/overlay'
import { RolePill } from '../components/StatusPills'

type Tab = 'users' | 'departments'

const ROLES: Role[] = ['executive', 'pm', 'member']

export function MasterDataPage() {
  const toast = useToast()
  const [tab, setTab] = useState<Tab>('users')
  const [query, setQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [editing, setEditing] = useState<User | null>(null)
  const [creating, setCreating] = useState(false)
  const [departmentModal, setDepartmentModal] = useState<Department | 'new' | null>(null)

  const users = useQuery<User[]>(() => api.get<User[]>('/users'), [])
  const departments = useQuery<Department[]>(() => api.get<Department[]>('/departments'), [])

  const rows = useMemo(() => {
    const list = users.data ?? []
    const term = query.trim().toLowerCase()
    return list.filter((user) => {
      if (roleFilter && user.role !== roleFilter) return false
      if (term && !user.name.toLowerCase().includes(term) && !user.email.toLowerCase().includes(term)) return false
      return true
    })
  }, [users.data, query, roleFilter])

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-lg border border-line bg-surface p-0.5">
          <button
            type="button"
            onClick={() => setTab('users')}
            className={cx(
              'flex items-center gap-1.5 rounded-[7px] px-2.5 py-1.5 text-sm font-medium transition',
              tab === 'users' ? 'bg-shell-900 text-white' : 'text-ink-500 hover:text-ink-900',
            )}
          >
            <Users2 className="size-3.5" strokeWidth={2} />
            Pengguna
            <span className={cx('rounded px-1 text-2xs tabular-nums', tab === 'users' ? 'bg-white/15 text-white' : 'bg-canvas text-ink-500')}>
              {users.data?.length ?? 0}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setTab('departments')}
            className={cx(
              'flex items-center gap-1.5 rounded-[7px] px-2.5 py-1.5 text-sm font-medium transition',
              tab === 'departments' ? 'bg-shell-900 text-white' : 'text-ink-500 hover:text-ink-900',
            )}
          >
            <Building2 className="size-3.5" strokeWidth={2} />
            Departemen
            <span className={cx('rounded px-1 text-2xs tabular-nums', tab === 'departments' ? 'bg-white/15 text-white' : 'bg-canvas text-ink-500')}>
              {departments.data?.length ?? 0}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          {tab === 'users' && (
            <>
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-400" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Cari nama atau email…"
                  className="h-8 w-[200px] rounded-lg border border-line-strong bg-surface pl-8 pr-2.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
              </div>
              <select
                value={roleFilter}
                onChange={(event) => setRoleFilter(event.target.value)}
                className="h-8 rounded-lg border border-line-strong bg-surface px-2 text-sm text-ink-700 focus:border-brand-500 focus:outline-none"
                aria-label="Filter peran"
              >
                <option value="">Semua peran</option>
                {ROLES.map((role) => (
                  <option key={role} value={role}>
                    {ROLE_LABEL[role]}
                  </option>
                ))}
              </select>
              <Button variant="primary" size="sm" icon={Plus} onClick={() => setCreating(true)}>
                Pengguna
              </Button>
            </>
          )}
          {tab === 'departments' && (
            <Button variant="primary" size="sm" icon={Plus} onClick={() => setDepartmentModal('new')}>
              Departemen
            </Button>
          )}
        </div>
      </div>

      {tab === 'users' ? (
        <Panel className="overflow-hidden">
          <PanelHeader
            title="Direktori Pengguna"
            description="Kapasitas mingguan dan tarif per jam menjadi dasar Capacity Guard dan burn rate."
            meta={<Badge tone="neutral">{rows.length} pengguna</Badge>}
            actions={<Button variant="ghost" size="sm" icon={RefreshCw} onClick={users.reload} loading={users.loading}>Segarkan</Button>}
          />

          {users.loading && !users.data ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 6 }).map((_, index) => (
                <SkeletonBlock key={index} className="h-11 w-full" />
              ))}
            </div>
          ) : rows.length === 0 ? (
            <EmptyState icon={Users2} title="Tidak ada pengguna" description="Ubah filter atau tambahkan pengguna baru." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-line bg-surface-muted/60">
                    {['Nama', 'Peran', 'Departemen', 'Kapasitas', 'Tarif / jam', 'Status', ''].map((header) => (
                      <th key={header} className="px-4 py-2 text-2xs font-medium uppercase tracking-[0.08em] text-ink-400">
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/80">
                  {rows.map((user) => (
                    <tr key={user.id} className="row-hover">
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={user.name} size="sm" />
                          <div className="min-w-0">
                            <p className="truncate text-md font-medium text-ink-900">{user.name}</p>
                            <p className="truncate font-mono text-2xs text-ink-400">{user.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        <RolePill role={user.role} />
                      </td>
                      <td className="px-4 py-2.5 text-sm text-ink-600">{user.department?.name ?? '—'}</td>
                      <td className="px-4 py-2.5 text-sm tabular-nums text-ink-700">{user.weekly_capacity_hours} jam/mgg</td>
                      <td className="px-4 py-2.5 text-sm tabular-nums text-ink-700">
                        {user.hourly_rate ? formatIDR(user.hourly_rate) : '—'}
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge tone={user.is_active ? 'ok' : 'neutral'} dot>
                          {user.is_active ? 'Aktif' : 'Nonaktif'}
                        </Badge>
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <IconButton icon={Pencil} label={`Edit ${user.name}`} size="sm" onClick={() => setEditing(user)} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      ) : (
        <Panel className="overflow-hidden">
          <PanelHeader
            title="Departemen"
            description="Departemen mengelompokkan engineer untuk rekomendasi Capacity Guard."
            meta={<Badge tone="neutral">{departments.data?.length ?? 0} departemen</Badge>}
          />
          {departments.loading && !departments.data ? (
            <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 5 }).map((_, index) => (
                <SkeletonBlock key={index} className="h-24 w-full" />
              ))}
            </div>
          ) : (
            <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
              {(departments.data ?? []).map((department) => (
                <div key={department.id} className="rounded-xl border border-line bg-surface p-3.5 transition hover:border-line-strong">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-mono text-2xs uppercase tracking-[0.08em] text-ink-400">{department.code}</p>
                      <p className="mt-0.5 text-md font-medium text-ink-900">{department.name}</p>
                    </div>
                    <IconButton icon={Pencil} label={`Edit ${department.name}`} size="sm" onClick={() => setDepartmentModal(department)} />
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <Badge tone="neutral">{department.user_count ?? 0} pengguna</Badge>
                    <Badge tone="brand">{department.engineer_count ?? 0} engineer</Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      )}

      <UserModal
        open={creating || Boolean(editing)}
        user={editing}
        departments={departments.data ?? []}
        onClose={() => {
          setEditing(null)
          setCreating(false)
        }}
        onSaved={(message) => {
          setEditing(null)
          setCreating(false)
          users.reload()
          departments.reload()
          toast.push({ tone: 'ok', title: message })
        }}
      />

      <DepartmentModal
        open={Boolean(departmentModal)}
        department={departmentModal === 'new' ? null : departmentModal}
        onClose={() => setDepartmentModal(null)}
        onSaved={(message) => {
          setDepartmentModal(null)
          departments.reload()
          toast.push({ tone: 'ok', title: message })
        }}
      />
    </div>
  )
}

function UserModal({
  open,
  user,
  departments,
  onClose,
  onSaved,
}: {
  open: boolean
  user: User | null
  departments: Department[]
  onClose: () => void
  onSaved: (message: string) => void
}) {
  const isEdit = Boolean(user)
  const [form, setForm] = useState({
    name: user?.name ?? '',
    email: user?.email ?? '',
    password: '',
    role: (user?.role ?? 'member') as Role,
    department_id: user?.department_id ? String(user.department_id) : '',
    weekly_capacity_hours: user?.weekly_capacity_hours ?? 40,
    hourly_rate: user?.hourly_rate ?? 225000,
    is_active: user?.is_active ?? true,
  })
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const key = `${open}-${user?.id ?? 'new'}`
  const [prevKey, setPrevKey] = useState(key)
  if (prevKey !== key) {
    setPrevKey(key)
    setForm({
      name: user?.name ?? '',
      email: user?.email ?? '',
      password: '',
      role: (user?.role ?? 'member') as Role,
      department_id: user?.department_id ? String(user.department_id) : '',
      weekly_capacity_hours: user?.weekly_capacity_hours ?? 40,
      hourly_rate: user?.hourly_rate ?? 225000,
      is_active: user?.is_active ?? true,
    })
    setError(null)
  }

  async function save() {
    setSaving(true)
    setError(null)
    try {
      const payload = {
        name: form.name,
        email: form.email,
        role: form.role,
        department_id: form.department_id ? Number(form.department_id) : null,
        weekly_capacity_hours: form.weekly_capacity_hours,
        hourly_rate: form.hourly_rate,
        is_active: form.is_active,
        ...(form.password ? { password: form.password } : {}),
      }

      if (isEdit && user) {
        await api.patch(`/users/${user.id}`, payload)
        onSaved('Pengguna diperbarui')
      } else {
        await api.post('/users', { ...payload, password: form.password })
        onSaved('Pengguna dibuat')
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(
          Object.values(err.errors)[0]?.[0] ??
            err.message,
        )
      } else {
        setError(errorMessage(err))
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? `Edit ${user?.name}` : 'Pengguna baru'}
      description="Perubahan tarif hanya memengaruhi approval berikutnya — cost snapshot historis tetap terkunci."
      width={620}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Batal</Button>
          <Button variant="primary" onClick={save} loading={saving}>
            {isEdit ? 'Simpan perubahan' : 'Buat pengguna'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-bad-100 bg-bad-50 px-3 py-2">
            <CircleAlert className="mt-0.5 size-3.5 shrink-0 text-bad-600" />
            <p className="text-sm leading-snug text-bad-700">{error}</p>
          </div>
        )}

        <FormGrid>
          <Field label="Nama lengkap" required>
            <Input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
          </Field>
          <Field label="Email korporat" required>
            <Input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
          </Field>
        </FormGrid>

        <FormGrid columns={3}>
          <Field label="Peran" required>
            <Select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value as Role })}>
              {ROLES.map((role) => (
                <option key={role} value={role}>
                  {ROLE_LABEL[role]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Departemen">
            <Select value={form.department_id} onChange={(event) => setForm({ ...form, department_id: event.target.value })}>
              <option value="">Tanpa departemen</option>
              {departments.map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Kapasitas / minggu" required hint="Default 40 jam">
            <Input
              type="number"
              min={1}
              max={80}
              value={form.weekly_capacity_hours}
              onChange={(event) => setForm({ ...form, weekly_capacity_hours: Number(event.target.value) })}
              suffix="jam"
            />
          </Field>
        </FormGrid>

        <FormGrid>
          <Field label="Tarif per jam" hint="Dipakai untuk cost burn saat approval">
            <Input
              type="number"
              min={0}
              step={5000}
              value={form.hourly_rate}
              onChange={(event) => setForm({ ...form, hourly_rate: Number(event.target.value) })}
              suffix="IDR"
            />
          </Field>
          <Field label={isEdit ? 'Kata sandi baru' : 'Kata sandi'} hint={isEdit ? 'Kosongkan bila tidak diubah' : 'Minimal 8 karakter'} required={!isEdit}>
            <Input
              type="password"
              value={form.password}
              onChange={(event) => setForm({ ...form, password: event.target.value })}
              placeholder={isEdit ? '••••••••' : ''}
            />
          </Field>
        </FormGrid>

        <div className="rounded-lg border border-line bg-surface-muted px-3 py-2.5">
          <Toggle
            checked={form.is_active}
            onChange={(value) => setForm({ ...form, is_active: value })}
            label="Akun aktif"
            description="Akun nonaktif tidak dapat login dan tidak muncul pada rekomendasi alokasi."
          />
        </div>
      </div>
    </Modal>
  )
}

function DepartmentModal({
  open,
  department,
  onClose,
  onSaved,
}: {
  open: boolean
  department: Department | null
  onClose: () => void
  onSaved: (message: string) => void
}) {
  const [code, setCode] = useState(department?.code ?? '')
  const [name, setName] = useState(department?.name ?? '')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const key = `${open}-${department?.id ?? 'new'}`
  const [prevKey, setPrevKey] = useState(key)
  if (prevKey !== key) {
    setPrevKey(key)
    setCode(department?.code ?? '')
    setName(department?.name ?? '')
    setError(null)
  }

  async function save() {
    setSaving(true)
    setError(null)
    try {
      if (department) {
        await api.patch(`/departments/${department.id}`, { code, name })
        onSaved('Departemen diperbarui')
      } else {
        await api.post('/departments', { code, name })
        onSaved('Departemen dibuat')
      }
    } catch (err) {
      setError(err instanceof ApiError ? (Object.values(err.errors)[0]?.[0] ?? err.message) : errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={department ? `Edit ${department.name}` : 'Departemen baru'}
      description="Kode departemen dipakai sebagai label singkat pada matriks kapasitas."
      width={440}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Batal</Button>
          <Button variant="primary" onClick={save} loading={saving}>Simpan</Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <div className="rounded-lg border border-bad-100 bg-bad-50 px-3 py-2 text-sm text-bad-700">{error}</div>}
        <FormGrid>
          <Field label="Kode" required hint="Maks. 20 karakter">
            <Input value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} placeholder="BE" />
          </Field>
          <Field label="Nama departemen" required>
            <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Backend Engineering" />
          </Field>
        </FormGrid>
      </div>
    </Modal>
  )
}
