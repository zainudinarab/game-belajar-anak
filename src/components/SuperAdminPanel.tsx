import React, { useEffect, useMemo, useState } from 'react'
import {
  BookOpen,
  Crown,
  FolderCog,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import { gameApi, type ApiUser } from '../api/client'

interface SuperAdminPanelProps {
  currentUserId: number
  onOpenThroneTab: (tab: 'approvals' | 'rapor' | 'children' | 'banksoal' | 'kurikulum') => void
}

export const SuperAdminPanel: React.FC<SuperAdminPanelProps> = ({
  currentUserId,
  onOpenThroneTab,
}) => {
  const [users, setUsers] = useState<ApiUser[]>([])
  const [totalQuestions, setTotalQuestions] = useState(0)
  const [totalRewards, setTotalRewards] = useState(0)
  const [loading, setLoading] = useState(true)
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'SUPERADMIN' | 'PARENT' | 'ANAK'>('ALL')
  const [searchQuery, setSearchQuery] = useState('')
  const [createUserOpen, setCreateUserOpen] = useState(false)

  const [form, setForm] = useState({
    username: '',
    nama_lengkap: '',
    password: '',
    role: 'ORANG_TUA' as 'SUPERADMIN' | 'ORANG_TUA' | 'GURU' | 'ANAK',
    parent_id: '',
  })

  const loadData = async () => {
    setLoading(true)
    try {
      const res = await gameApi.getAdminUsers()
      setUsers(res.users || [])
      setTotalQuestions(res.total_questions || 0)
      setTotalRewards(res.total_rewards || 0)
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const parents = users.filter((u) => u.role === 'ORANG_TUA' || u.role === 'GURU')

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (roleFilter === 'SUPERADMIN' && u.role !== 'SUPERADMIN') return false
      if (roleFilter === 'PARENT' && u.role !== 'ORANG_TUA' && u.role !== 'GURU') return false
      if (roleFilter === 'ANAK' && u.role !== 'ANAK') return false
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase()
        if (
          !u.nama_lengkap.toLowerCase().includes(q) &&
          !u.username.toLowerCase().includes(q)
        ) {
          return false
        }
      }
      return true
    })
  }, [users, roleFilter, searchQuery])

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await gameApi.createAdminUser({
        username: form.username,
        nama_lengkap: form.nama_lengkap,
        password: form.password,
        role: form.role,
        parent_id:
          form.role === 'ANAK' && form.parent_id ? Number(form.parent_id) : null,
      })
      setForm({
        username: '',
        nama_lengkap: '',
        password: '',
        role: 'ORANG_TUA',
        parent_id: '',
      })
      setCreateUserOpen(false)
      loadData()
    } catch (err: any) {
      alert(err?.message || 'Gagal membuat akun')
    }
  }

  const handleDelete = async (u: ApiUser) => {
    if (!confirm(`Hapus akun ${u.nama_lengkap} (${u.username})?`)) return
    try {
      await gameApi.deleteAdminUser(u.id)
      loadData()
    } catch (err: any) {
      alert(err?.message || 'Gagal menghapus akun')
    }
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-pop">
      {/* Header Superadmin */}
      <div className="rounded-3xl bg-gradient-to-r from-slate-900 via-indigo-900 to-purple-900 text-white p-6 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-14 h-14 rounded-2xl bg-white/15 backdrop-blur-xs flex items-center justify-center shrink-0">
            <ShieldAlert size={30} className="text-amber-300" />
          </div>
          <div>
            <h1 className="text-2xl font-black">Panel Superadmin Kerajaan</h1>
            <p className="text-xs sm:text-sm text-indigo-100">
              Pusat kendali akun pengguna, Master Kurikulum &amp; Dunia, serta Bank Soal.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setCreateUserOpen(true)}
          className="px-4 py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black flex items-center gap-1.5 cursor-pointer shrink-0 shadow-md"
        >
          <Plus size={16} />
          <span>Tambah Akun Baru</span>
        </button>
      </div>

      {/* Menu Pintas Manajemen Superadmin */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-left text-xs">
        <button
          type="button"
          onClick={() => onOpenThroneTab('banksoal')}
          className="group p-5 rounded-3xl bg-gradient-to-br from-indigo-600 to-purple-700 text-white shadow-md border-b-4 border-indigo-900 hover:-translate-y-0.5 active:translate-y-0.5 transition cursor-pointer flex items-center gap-4"
        >
          <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center shrink-0 group-hover:scale-110 transition">
            <BookOpen size={24} />
          </div>
          <div className="min-w-0">
            <div className="font-black text-base">Bank Soal ({totalQuestions})</div>
            <div className="text-[11px] text-indigo-100">
              Tambah/Edit soal modal, Prompt AI, &amp; Impor JSON
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onOpenThroneTab('kurikulum')}
          className="group p-5 rounded-3xl bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 shadow-md border-b-4 border-orange-700 hover:-translate-y-0.5 active:translate-y-0.5 transition cursor-pointer flex items-center gap-4"
        >
          <div className="w-12 h-12 rounded-2xl bg-white/40 flex items-center justify-center shrink-0 group-hover:scale-110 transition">
            <FolderCog size={24} />
          </div>
          <div className="min-w-0">
            <div className="font-black text-base">Master Kurikulum</div>
            <div className="text-[11px] text-slate-900/80">
              Kelola Dunia/Kerajaan, Jenjang, Kelas, &amp; Mapel
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onOpenThroneTab('children')}
          className="group p-5 rounded-3xl bg-gradient-to-br from-sky-500 to-teal-600 text-white shadow-md border-b-4 border-teal-800 hover:-translate-y-0.5 active:translate-y-0.5 transition cursor-pointer flex items-center gap-4"
        >
          <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center shrink-0 group-hover:scale-110 transition">
            <Crown size={24} />
          </div>
          <div className="min-w-0">
            <div className="font-black text-base">Atur Anak &amp; Hadiah</div>
            <div className="text-[11px] text-sky-100">
              Setting kelas anak &amp; persetujuan berlian ({totalRewards})
            </div>
          </div>
        </button>
      </div>

      {/* Ringkasan Statistik */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="bg-white rounded-2xl border-2 border-slate-200 p-4">
          <div className="text-slate-500 font-bold">Total Akun</div>
          <div className="text-2xl font-black text-slate-900 mt-1">{users.length}</div>
        </div>
        <div className="bg-white rounded-2xl border-2 border-amber-200 p-4">
          <div className="text-amber-700 font-bold">Orang Tua / Guru</div>
          <div className="text-2xl font-black text-amber-900 mt-1">{parents.length}</div>
        </div>
        <div className="bg-white rounded-2xl border-2 border-sky-200 p-4">
          <div className="text-sky-700 font-bold">Pemain / Anak</div>
          <div className="text-2xl font-black text-sky-900 mt-1">
            {users.filter((u) => u.role === 'ANAK').length}
          </div>
        </div>
        <div className="bg-white rounded-2xl border-2 border-emerald-200 p-4">
          <div className="text-emerald-700 font-bold">Bank Soal / Hadiah</div>
          <div className="text-2xl font-black text-emerald-900 mt-1">
            {totalQuestions} / {totalRewards}
          </div>
        </div>
      </div>

      {/* Daftar Semua Pengguna + Pencarian & Filter */}
      <div className="bg-white rounded-3xl border-2 border-slate-200 p-5 space-y-4 text-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="font-black text-sm text-slate-800 flex items-center gap-1.5">
            <Users size={16} className="text-indigo-600" />
            <span>Daftar Semua Pengguna ({filteredUsers.length})</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                size={14}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama / username..."
                className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 font-semibold"
              />
            </div>

            <div className="inline-flex gap-1 bg-slate-100 p-1 rounded-xl">
              {[
                { id: 'ALL' as const, label: 'Semua' },
                { id: 'SUPERADMIN' as const, label: 'Admin' },
                { id: 'PARENT' as const, label: 'Ortu/Guru' },
                { id: 'ANAK' as const, label: 'Anak' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setRoleFilter(t.id)}
                  className={`px-2.5 py-1 rounded-lg font-black cursor-pointer transition ${
                    roleFilter === t.id
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-6 text-slate-400">Memuat daftar akun...</div>
        ) : filteredUsers.length === 0 ? (
          <div className="text-center py-6 text-slate-400 italic">
            Tidak ada pengguna yang cocok.
          </div>
        ) : (
          <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
            {filteredUsers.map((u) => (
              <div
                key={u.id}
                className="p-3 rounded-2xl bg-slate-50 hover:bg-slate-100/80 border border-slate-200 flex items-center justify-between gap-3 transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-2xl">{u.active_avatar || '👤'}</span>
                  <div className="min-w-0">
                    <div className="font-black text-slate-800 truncate">
                      {u.nama_lengkap}{' '}
                      <span className="text-slate-400 font-semibold">@{u.username}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-lg font-black text-[10px] ${
                          u.role === 'SUPERADMIN'
                            ? 'bg-purple-100 text-purple-800'
                            : u.role === 'ORANG_TUA' || u.role === 'GURU'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-sky-100 text-sky-800'
                        }`}
                      >
                        {u.role}
                      </span>
                      {u.role === 'ANAK' && (
                        <span>
                          {u.target_mode} • {u.jenjang}
                          {u.kelas && u.kelas !== 'SEMUA' ? ` (${u.kelas})` : ''} • ⭐ {u.stars} • 💎{' '}
                          {u.diamonds}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                {u.id !== currentUserId && (
                  <button
                    type="button"
                    onClick={() => handleDelete(u)}
                    className="p-2 text-rose-600 hover:bg-rose-50 rounded-xl cursor-pointer shrink-0"
                    title="Hapus akun"
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal Tambah Akun Baru */}
      {createUserOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateUser}
            className="bg-white rounded-3xl max-w-lg w-full shadow-2xl border-2 border-indigo-200 overflow-hidden animate-pop"
          >
            <div className="px-6 py-4 bg-gradient-to-r from-indigo-700 to-purple-700 text-white flex items-center justify-between">
              <div className="font-black text-base flex items-center gap-2">
                <Plus size={18} />
                <span>Buat Akun Pengguna Baru</span>
              </div>
              <button
                type="button"
                onClick={() => setCreateUserOpen(false)}
                className="p-1 rounded-xl bg-white/15 hover:bg-white/25 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <div>
                <label className="font-bold block mb-1">Nama Lengkap *</label>
                <input
                  type="text"
                  required
                  value={form.nama_lengkap}
                  onChange={(e) => setForm({ ...form, nama_lengkap: e.target.value })}
                  placeholder="Contoh: Ustadz Ahmad / Budi"
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-slate-50"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold block mb-1">Username *</label>
                  <input
                    type="text"
                    required
                    value={form.username}
                    onChange={(e) => setForm({ ...form, username: e.target.value })}
                    placeholder="username"
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-slate-50"
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1">Password *</label>
                  <input
                    type="password"
                    required
                    minLength={4}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="Min 4 karakter"
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-slate-50"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold block mb-1">Role</label>
                  <select
                    value={form.role}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        role: e.target.value as 'SUPERADMIN' | 'ORANG_TUA' | 'GURU' | 'ANAK',
                      })
                    }
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 font-bold"
                  >
                    <option value="ORANG_TUA">Orang Tua / Raja</option>
                    <option value="GURU">Guru</option>
                    <option value="ANAK">Anak / Ksatria</option>
                    <option value="SUPERADMIN">Superadmin</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold block mb-1">Hubungkan ke Orang Tua</label>
                  <select
                    disabled={form.role !== 'ANAK'}
                    value={form.parent_id}
                    onChange={(e) => setForm({ ...form, parent_id: e.target.value })}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 font-bold disabled:opacity-40"
                  >
                    <option value="">Opsional</option>
                    {parents.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nama_lengkap} (@{p.username})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-2 text-xs">
              <button
                type="button"
                onClick={() => setCreateUserOpen(false)}
                className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black cursor-pointer"
              >
                + Simpan Akun Baru
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
