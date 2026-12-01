import React, { useEffect, useState } from 'react'
import {
  CheckCircle2,
  Crown,
  Download,
  Edit3,
  Plus,
  Search,
  Shield,
  Trash2,
  Upload,
  Wand2,
  XCircle,
} from 'lucide-react'
import { QuestionImportModal, exportQuestionsToJson } from './QuestionImportModal'
import { PromptGeneratorModal } from './PromptGeneratorModal'
import { QuestionFormModal } from './QuestionFormModal'
import { ParentMonitorPanel } from './ParentMonitorPanel'
import {
  gameApi,
  type ApiRewardLog,
  type ApiUser,
  type MasterJenjang,
  type MasterKelas,
  type MasterMapel,
  type MasterWorld,
} from '../api/client'
import {
  KELAS_BY_JENJANG,
  MAPEL_OPTIONS,
  mergeWorldCatalog,
  type JenjangSekolah,
  type ModeTema,
  type Question,
} from '../data/questions'

const WORLD_THEMES = [
  { label: 'Biru Langit', gradient: 'from-sky-400 to-blue-600', badgeBg: 'bg-sky-100 text-sky-800' },
  { label: 'Hijau Alam', gradient: 'from-emerald-400 to-teal-600', badgeBg: 'bg-emerald-100 text-emerald-800' },
  { label: 'Oranye Cerah', gradient: 'from-amber-400 to-orange-500', badgeBg: 'bg-amber-100 text-amber-800' },
  { label: 'Ungu Kerajaan', gradient: 'from-purple-400 to-fuchsia-600', badgeBg: 'bg-purple-100 text-purple-800' },
  { label: 'Merah Petualang', gradient: 'from-rose-400 to-pink-600', badgeBg: 'bg-rose-100 text-rose-800' },
  { label: 'Indigo Malam', gradient: 'from-indigo-500 to-purple-700', badgeBg: 'bg-indigo-100 text-indigo-800' },
]

type ThroneTab = 'approvals' | 'rapor' | 'children' | 'banksoal' | 'kurikulum'

interface KingdomThroneProps {
  questions: Question[]
  initialTab?: ThroneTab
  isSuperAdmin?: boolean
  onQuestionsChange: (next: Question[]) => void
  onWorldsChange?: (next: MasterWorld[]) => void
  onBack: () => void
}

export const KingdomThrone: React.FC<KingdomThroneProps> = ({
  questions,
  initialTab = 'approvals',
  isSuperAdmin = false,
  onQuestionsChange,
  onWorldsChange,
  onBack,
}) => {
  const [children, setChildren] = useState<ApiUser[]>([])
  const [rewardLogs, setRewardLogs] = useState<ApiRewardLog[]>([])
  const [masterJenjang, setMasterJenjang] = useState<MasterJenjang[]>([])
  const [masterKelas, setMasterKelas] = useState<MasterKelas[]>([])
  const [masterMapel, setMasterMapel] = useState<MasterMapel[]>([])
  const [masterWorlds, setMasterWorlds] = useState<MasterWorld[]>([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<ThroneTab>(initialTab)
  const [selectedMonitorChildId, setSelectedMonitorChildId] = useState<number | null>(null)
  const [importModalOpen, setImportModalOpen] = useState(false)
  const [promptModalOpen, setPromptModalOpen] = useState(false)
  const [questionModalOpen, setQuestionModalOpen] = useState(false)
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null)

  // Form Master Kurikulum
  const [newJenjangKode, setNewJenjangKode] = useState('')
  const [newJenjangNama, setNewJenjangNama] = useState('')
  const [newKelasJenjangId, setNewKelasJenjangId] = useState<number>(0)
  const [newKelasNama, setNewKelasNama] = useState('')
  const [newMapelNama, setNewMapelNama] = useState('')
  const [newMapelIkon, setNewMapelIkon] = useState('📘')
  const [newMapelFormal, setNewMapelFormal] = useState(true)
  const [newWorldTitle, setNewWorldTitle] = useState('')
  const [newWorldSubtitle, setNewWorldSubtitle] = useState('')
  const [newWorldEmoji, setNewWorldEmoji] = useState('🏰')
  const [newWorldThemeIdx, setNewWorldThemeIdx] = useState(0)

  // Form Tambah Anak (Ksatria)
  const [childForm, setChildForm] = useState({
    username: '',
    nama_lengkap: '',
    password: '',
    target_mode: 'FORMAL' as ModeTema,
    jenjang: 'SD' as JenjangSekolah,
    kelas: 'Kelas 1',
    mata_pelajaran_fokus: '',
    diamond_rate_rp: 500,
  })

  // Filter Bank Soal
  const [filterMode, setFilterMode] = useState<string>('ALL')
  const [filterJenjang, setFilterJenjang] = useState<string>('ALL')
  const [filterKelas, setFilterKelas] = useState<string>('ALL')
  const [filterWorld, setFilterWorld] = useState<string>('ALL')
  const [filterType, setFilterType] = useState<string>('ALL')
  const [searchBank, setSearchBank] = useState('')

  const loadKingdomData = async () => {
    setLoading(true)
    try {
      const [data, curr] = await Promise.all([
        gameApi.getKingdomChildren(),
        gameApi.getCurriculum().catch(() => null),
      ])
      setChildren(data.children || [])
      setRewardLogs(data.reward_logs || [])
      if (curr) {
        setMasterJenjang(curr.jenjang || [])
        setMasterKelas(curr.kelas || [])
        setMasterMapel(curr.mapel || [])
        setMasterWorlds(curr.worlds || [])
        onWorldsChange?.(curr.worlds || [])
        if (curr.jenjang?.length > 0 && newKelasJenjangId === 0) {
          const firstFormal = curr.jenjang.find((j) => j.kode !== 'UMUM') || curr.jenjang[0]
          setNewKelasJenjangId(firstFormal.id)
        }
      }
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    setTab(initialTab)
  }, [initialTab])

  useEffect(() => {
    loadKingdomData()
  }, [])

  const handleCreateChild = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await gameApi.createChild(childForm)
      setChildForm({
        username: '',
        nama_lengkap: '',
        password: '',
        target_mode: 'FORMAL',
        jenjang: 'SD',
        kelas: 'Kelas 1',
        mata_pelajaran_fokus: '',
        diamond_rate_rp: 500,
      })
      loadKingdomData()
    } catch (err: any) {
      alert(err?.message || 'Gagal menambah akun anak')
    }
  }

  const handleUpdateChild = async (child: ApiUser, updates: Partial<ApiUser>) => {
    try {
      await gameApi.updateChildConfig(child.id, {
        target_mode: (updates.target_mode || child.target_mode) as ModeTema,
        jenjang: (updates.jenjang || child.jenjang) as JenjangSekolah,
        kelas: updates.kelas !== undefined ? updates.kelas : child.kelas || 'SEMUA',
        mata_pelajaran_fokus:
          updates.mata_pelajaran_fokus !== undefined
            ? updates.mata_pelajaran_fokus
            : child.mata_pelajaran_fokus,
        diamond_rate_rp:
          updates.diamond_rate_rp !== undefined ? updates.diamond_rate_rp : child.diamond_rate_rp,
      })
      loadKingdomData()
    } catch (err: any) {
      alert(err?.message || 'Gagal memperbarui aturan anak')
    }
  }

  const handleApprove = async (id: number) => {
    if (!confirm('Setujui pengajuan ini dan berikan uang/hadiahnya kepada anak?')) return
    try {
      await gameApi.approveReward(id)
      loadKingdomData()
    } catch (err: any) {
      alert(err?.message || 'Gagal menyetujui')
    }
  }

  const handleReject = async (id: number) => {
    if (!confirm('Tolak pengajuan ini? Berlian akan dikembalikan ke brankas anak.')) return
    try {
      await gameApi.rejectReward(id)
      loadKingdomData()
    } catch (err: any) {
      alert(err?.message || 'Gagal menolak')
    }
  }

  const handleDeleteQuestion = async (q: Question) => {
    if (!confirm(`Hapus soal "${q.prompt.slice(0, 60)}"?`)) return
    try {
      await gameApi.deleteQuestion(q.id)
      onQuestionsChange(questions.filter((item) => item.id !== q.id))
    } catch (err: any) {
      alert(err?.message || 'Gagal menghapus soal')
    }
  }

  const handleQuestionSaved = (saved: Question, isEdit: boolean) => {
    if (isEdit) {
      onQuestionsChange(questions.map((q) => (q.id === saved.id ? saved : q)))
    } else {
      onQuestionsChange([...questions, saved])
    }
  }

  const worldOptions = mergeWorldCatalog(
    masterWorlds.map((w) => ({
      id: w.id,
      title: w.title,
      subtitle: w.subtitle,
      emoji: w.emoji,
      gradient: w.gradient,
      badgeBg: w.badge_bg,
    })),
    questions
  )

  const pendingLogs = rewardLogs.filter((l) => l.status === 'PENDING')
  const filteredBank = questions.filter((q) => {
    if (filterMode !== 'ALL' && (q.modeTema || 'BEBAS') !== filterMode) return false
    if (filterJenjang !== 'ALL' && (q.jenjang || 'UMUM') !== filterJenjang) return false
    if (filterKelas !== 'ALL' && (q.kelas || 'SEMUA') !== filterKelas) return false
    if (filterWorld !== 'ALL' && q.worldId !== filterWorld) return false
    if (filterType !== 'ALL' && (q.type || 'choice') !== filterType) return false
    if (searchBank.trim()) {
      const needle = searchBank.trim().toLowerCase()
      const hay = `${q.prompt} ${q.mataPelajaran || ''} ${q.kelas || ''}`.toLowerCase()
      if (!hay.includes(needle)) return false
    }
    return true
  })

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-pop">
      {/* Header Singgasana Raja / Superadmin */}
      <div
        className={`rounded-3xl text-white p-6 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
          isSuperAdmin
            ? 'bg-gradient-to-r from-indigo-700 via-purple-700 to-fuchsia-600'
            : 'bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500'
        }`}
      >
        <div className="flex items-center gap-3.5">
          <div className="w-14 h-14 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
            <Crown size={30} />
          </div>
          <div>
            <h1 className="text-2xl font-black">
              {isSuperAdmin ? 'Manajemen Bank Soal & Kurikulum' : 'Singgasana Raja & Ratu'}
            </h1>
            <p className="text-xs text-white/85 mt-0.5">
              {isSuperAdmin
                ? 'Tambah & edit soal dengan modal, buat prompt AI, impor JSON, dan kelola Dunia / Kurikulum.'
                : 'Setujui penukaran berlian anak, atur kategori soal (Formal TK–SMA / Bebas), dan pantau Bank Soal.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2.5 rounded-2xl bg-white text-slate-900 font-black text-xs self-start sm:self-auto cursor-pointer shadow-xs"
        >
          {isSuperAdmin ? '← Kembali ke Superadmin' : '← Kembali ke Peta'}
        </button>
      </div>

      {/* Tab Switcher */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab('approvals')}
          className={`px-4 py-2.5 rounded-2xl text-xs font-black cursor-pointer transition ${
            tab === 'approvals'
              ? 'bg-slate-900 text-white'
              : 'bg-white border-2 border-slate-200 text-slate-700'
          }`}
        >
          💎 Persetujuan Hadiah ({pendingLogs.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('rapor')}
          className={`px-4 py-2.5 rounded-2xl text-xs font-black cursor-pointer transition ${
            tab === 'rapor'
              ? 'bg-slate-900 text-white'
              : 'bg-white border-2 border-slate-200 text-slate-700'
          }`}
        >
          📊 Rapor &amp; Pantau Anak
        </button>
        <button
          type="button"
          onClick={() => setTab('children')}
          className={`px-4 py-2.5 rounded-2xl text-xs font-black cursor-pointer transition ${
            tab === 'children'
              ? 'bg-slate-900 text-white'
              : 'bg-white border-2 border-slate-200 text-slate-700'
          }`}
        >
          🛡️ Ksatria / Anak ({children.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('banksoal')}
          className={`px-4 py-2.5 rounded-2xl text-xs font-black cursor-pointer transition ${
            tab === 'banksoal'
              ? 'bg-slate-900 text-white'
              : 'bg-white border-2 border-slate-200 text-slate-700'
          }`}
        >
          📚 Bank Soal ({questions.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('kurikulum')}
          className={`px-4 py-2.5 rounded-2xl text-xs font-black cursor-pointer transition ${
            tab === 'kurikulum'
              ? 'bg-slate-900 text-white'
              : 'bg-white border-2 border-slate-200 text-slate-700'
          }`}
        >
          🗂️ Master Kurikulum
        </button>
      </div>

      {/* TAB 1: PERSETUJUAN HADIAH BERLIAN */}
      {tab === 'approvals' && (
        <div className="bg-white rounded-3xl border-2 border-slate-200 p-5 space-y-4">
          <h2 className="font-black text-sm text-slate-800">
            Pengajuan Tukar Berlian dari Anak
          </h2>
          {loading ? (
            <div className="text-xs text-slate-400 py-6 text-center">Memuat pengajuan...</div>
          ) : rewardLogs.length === 0 ? (
            <div className="text-xs text-slate-400 py-8 text-center italic">
              Belum ada pengajuan penukaran berlian dari anak.
            </div>
          ) : (
            <div className="space-y-3">
              {rewardLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-4 rounded-2xl border-2 border-slate-100 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-black text-sm text-slate-800">
                      {log.user_name || `Anak #${log.user_id}`} • 💎 {log.diamonds} Berlian ={' '}
                      <span className="text-emerald-700">
                        Rp {log.amount_rp.toLocaleString('id-ID')}
                      </span>
                    </div>
                    <div className="text-slate-500 mt-0.5">{log.note}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {log.status === 'PENDING' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleApprove(log.id)}
                          className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCircle2 size={14} />
                          <span>Setujui &amp; Beri Uang</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReject(log.id)}
                          className="px-3 py-2 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-800 font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <XCircle size={14} />
                          <span>Tolak</span>
                        </button>
                      </>
                    ) : (
                      <span
                        className={`px-3 py-1 rounded-full font-black text-[11px] ${
                          log.status === 'APPROVED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {log.status === 'APPROVED' ? 'Disetujui 👑' : 'Ditolak'}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 1B: RAPOR & PEMANTAUAN BELAJAR ANAK */}
      {tab === 'rapor' && (
        <ParentMonitorPanel
          childrenList={children}
          worldOptions={worldOptions}
          selectedChildId={selectedMonitorChildId}
          onSelectChild={setSelectedMonitorChildId}
        />
      )}

      {/* TAB 2: KELOLA KSATRIA / ANAK & KATEGORI SOALNYA */}
      {tab === 'children' && (
        <div className="space-y-5">
          {/* Daftar Anak */}
          <div className="bg-white rounded-3xl border-2 border-slate-200 p-5 space-y-4">
            <h2 className="font-black text-sm text-slate-800 flex items-center gap-2">
              <Shield size={16} className="text-sky-600" />
              <span>Atur Kategori &amp; Jenjang Soal untuk Setiap Anak</span>
            </h2>
            {children.length === 0 ? (
              <div className="text-xs text-slate-400 italic py-4 text-center">
                Belum ada akun anak terdaftar di bawah akun Raja ini.
              </div>
            ) : (
              <div className="space-y-3">
                {children.map((ch) => (
                  <div
                    key={ch.id}
                    className="p-4 rounded-2xl border-2 border-slate-100 bg-slate-50 space-y-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="text-2xl">{ch.active_avatar || '🦊'}</span>
                        <div>
                          <div className="font-black text-sm text-slate-800">{ch.nama_lengkap}</div>
                          <div className="text-[11px] text-slate-500">
                            Username: <strong>{ch.username}</strong> &bull; ⭐ {ch.stars} &bull; 💎 {ch.diamonds}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedMonitorChildId(ch.id)
                          setTab('rapor')
                        }}
                        className="px-3 py-1.5 rounded-xl bg-sky-100 hover:bg-sky-200 text-sky-900 font-black text-[11px] cursor-pointer"
                      >
                        📊 Lihat Rapor Belajar
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
                      <div>
                        <label className="font-bold text-[11px] text-slate-500 block mb-1">
                          Tema Soal
                        </label>
                        <select
                          value={ch.target_mode || 'BEBAS'}
                          onChange={(e) => {
                            const nextMode = e.target.value as ModeTema
                            const nextJenjang =
                              nextMode === 'BEBAS' ? 'UMUM' : ch.jenjang === 'UMUM' ? 'SD' : ch.jenjang
                            handleUpdateChild(ch, {
                              target_mode: nextMode,
                              jenjang: nextJenjang,
                              kelas: nextMode === 'BEBAS' ? 'SEMUA' : ch.kelas || 'SEMUA',
                            })
                          }}
                          className="w-full border border-slate-200 rounded-xl px-2.5 py-2 bg-white font-bold"
                        >
                          <option value="BEBAS">Bebas (Permainan Umum)</option>
                          <option value="FORMAL">Formal (Sekolah TK–SMA)</option>
                        </select>
                      </div>

                      <div>
                        <label className="font-bold text-[11px] text-slate-500 block mb-1">
                          Jenjang Sekolah
                        </label>
                        <select
                          disabled={(ch.target_mode || 'BEBAS') === 'BEBAS'}
                          value={ch.jenjang || 'UMUM'}
                          onChange={(e) => {
                            const nextJenjang = e.target.value as JenjangSekolah
                            handleUpdateChild(ch, {
                              jenjang: nextJenjang,
                              kelas: 'SEMUA',
                            })
                          }}
                          className="w-full border border-slate-200 rounded-xl px-2.5 py-2 bg-white font-bold disabled:opacity-50"
                        >
                          <option value="UMUM">Semua / Umum</option>
                          <option value="TK">TK / PAUD</option>
                          <option value="SD">SD / MI</option>
                          <option value="SMP">SMP / MTs</option>
                          <option value="SMA">SMA / MA / SMK</option>
                        </select>
                      </div>

                      <div>
                        <label className="font-bold text-[11px] text-slate-500 block mb-1">
                          Kelas
                        </label>
                        <select
                          disabled={(ch.target_mode || 'BEBAS') === 'BEBAS'}
                          value={ch.kelas || 'SEMUA'}
                          onChange={(e) =>
                            handleUpdateChild(ch, { kelas: e.target.value })
                          }
                          className="w-full border border-slate-200 rounded-xl px-2.5 py-2 bg-white font-bold disabled:opacity-50"
                        >
                          {(KELAS_BY_JENJANG[(ch.jenjang || 'UMUM') as JenjangSekolah] || ['SEMUA']).map(
                            (k) => (
                              <option key={k} value={k}>
                                {k === 'SEMUA' ? 'Semua Kelas' : k}
                              </option>
                            )
                          )}
                        </select>
                      </div>

                      <div>
                        <label className="font-bold text-[11px] text-slate-500 block mb-1">
                          Fokus Mata Pelajaran
                        </label>
                        <select
                          value={ch.mata_pelajaran_fokus || ''}
                          onChange={(e) =>
                            handleUpdateChild(ch, { mata_pelajaran_fokus: e.target.value })
                          }
                          className="w-full border border-slate-200 rounded-xl px-2.5 py-2 bg-white font-bold"
                        >
                          <option value="">Semua Pelajaran</option>
                          {MAPEL_OPTIONS.map((m) => (
                            <option key={m} value={m}>
                              {m}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="font-bold text-[11px] text-slate-500 block mb-1">
                          Nilai 1 💎 (Rp)
                        </label>
                        <input
                          type="number"
                          step={100}
                          defaultValue={ch.diamond_rate_rp}
                          onBlur={(e) =>
                            handleUpdateChild(ch, { diamond_rate_rp: Number(e.target.value) || 0 })
                          }
                          className="w-full border border-slate-200 rounded-xl px-2.5 py-2 bg-white font-bold"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Tambah Akun Anak Baru */}
          <form
            onSubmit={handleCreateChild}
            className="bg-white rounded-3xl border-2 border-slate-200 p-5 space-y-3 text-xs"
          >
            <div className="font-black text-sm text-slate-800 flex items-center gap-1.5">
              <Plus size={16} className="text-emerald-600" />
              <span>Daftarkan Ksatria / Anak Baru</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                placeholder="Nama Anak *"
                value={childForm.nama_lengkap}
                onChange={(e) => setChildForm({ ...childForm, nama_lengkap: e.target.value })}
                className="border border-slate-200 rounded-xl px-3 py-2 bg-slate-50"
              />
              <input
                type="text"
                required
                placeholder="Username login *"
                value={childForm.username}
                onChange={(e) => setChildForm({ ...childForm, username: e.target.value })}
                className="border border-slate-200 rounded-xl px-3 py-2 bg-slate-50"
              />
              <input
                type="password"
                required
                placeholder="Password (min 4) *"
                value={childForm.password}
                onChange={(e) => setChildForm({ ...childForm, password: e.target.value })}
                className="border border-slate-200 rounded-xl px-3 py-2 bg-slate-50"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                value={childForm.target_mode}
                onChange={(e) => {
                  const nextMode = e.target.value as ModeTema
                  setChildForm({
                    ...childForm,
                    target_mode: nextMode,
                    jenjang: nextMode === 'BEBAS' ? 'UMUM' : 'SD',
                    kelas: nextMode === 'BEBAS' ? 'SEMUA' : 'Kelas 1',
                  })
                }}
                className="border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 font-bold"
              >
                <option value="BEBAS">Tema Bebas</option>
                <option value="FORMAL">Tema Formal (Sekolah)</option>
              </select>
              <select
                disabled={childForm.target_mode === 'BEBAS'}
                value={childForm.jenjang}
                onChange={(e) => {
                  const nextJenjang = e.target.value as JenjangSekolah
                  const kelasList = KELAS_BY_JENJANG[nextJenjang] || ['SEMUA']
                  setChildForm({
                    ...childForm,
                    jenjang: nextJenjang,
                    kelas: kelasList[1] || 'SEMUA',
                  })
                }}
                className="border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 font-bold disabled:opacity-50"
              >
                <option value="TK">TK / PAUD</option>
                <option value="SD">SD / MI</option>
                <option value="SMP">SMP / MTs</option>
                <option value="SMA">SMA / MA / SMK</option>
              </select>
              <select
                disabled={childForm.target_mode === 'BEBAS'}
                value={childForm.kelas}
                onChange={(e) => setChildForm({ ...childForm, kelas: e.target.value })}
                className="border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 font-bold disabled:opacity-50"
              >
                {(KELAS_BY_JENJANG[childForm.jenjang] || ['SEMUA']).map((k) => (
                  <option key={k} value={k}>
                    {k === 'SEMUA' ? 'Semua Kelas' : k}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black cursor-pointer"
              >
                + Buat Akun Anak
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 3: BANK SOAL FORMAL & BEBAS */}
      {tab === 'banksoal' && (
        <div className="space-y-4">
          {/* Action Toolbar Ringkas */}
          <div className="bg-white rounded-3xl border-2 border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div>
              <div className="font-black text-sm text-slate-800">
                📚 Kelola Bank Soal ({questions.length} Soal Tersimpan)
              </div>
              <div className="text-[11px] text-slate-500">
                Tambah manual lewat modal, generate prompt AI, atau impor massal lewat JSON.
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingQuestion(null)
                  setQuestionModalOpen(true)
                }}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Plus size={15} />
                <span>Tambah Soal</span>
              </button>
              <button
                type="button"
                onClick={() => setPromptModalOpen(true)}
                className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-900 font-black flex items-center gap-1.5 cursor-pointer"
              >
                <Wand2 size={14} />
                <span>Buat Prompt AI</span>
              </button>
              <button
                type="button"
                onClick={() => setImportModalOpen(true)}
                className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black flex items-center gap-1.5 cursor-pointer"
              >
                <Upload size={14} />
                <span>Impor JSON</span>
              </button>
              <button
                type="button"
                onClick={() => exportQuestionsToJson(questions)}
                className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Download size={14} />
                <span>Ekspor JSON</span>
              </button>
            </div>
          </div>

          {/* Daftar Bank Soal + Pencarian & Filter */}
          <div className="bg-white rounded-3xl border-2 border-slate-200 p-5 space-y-4 text-xs">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  value={searchBank}
                  onChange={(e) => setSearchBank(e.target.value)}
                  placeholder="Cari pertanyaan, mapel, atau kelas..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-semibold"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <select
                  value={filterMode}
                  onChange={(e) => setFilterMode(e.target.value)}
                  className="border border-slate-200 rounded-xl px-2.5 py-1.5 bg-slate-50 font-bold"
                >
                  <option value="ALL">Semua Tema</option>
                  <option value="BEBAS">BEBAS</option>
                  <option value="FORMAL">FORMAL</option>
                </select>
                <select
                  value={filterJenjang}
                  onChange={(e) => {
                    setFilterJenjang(e.target.value)
                    setFilterKelas('ALL')
                  }}
                  className="border border-slate-200 rounded-xl px-2.5 py-1.5 bg-slate-50 font-bold"
                >
                  <option value="ALL">Semua Jenjang</option>
                  <option value="UMUM">UMUM</option>
                  <option value="TK">TK</option>
                  <option value="SD">SD</option>
                  <option value="SMP">SMP</option>
                  <option value="SMA">SMA</option>
                </select>
                {filterJenjang !== 'ALL' && filterJenjang !== 'UMUM' && (
                  <select
                    value={filterKelas}
                    onChange={(e) => setFilterKelas(e.target.value)}
                    className="border border-slate-200 rounded-xl px-2.5 py-1.5 bg-slate-50 font-bold"
                  >
                    <option value="ALL">Semua Kelas</option>
                    {(KELAS_BY_JENJANG[filterJenjang as JenjangSekolah] || [])
                      .filter((k) => k !== 'SEMUA')
                      .map((k) => (
                        <option key={k} value={k}>
                          {k}
                        </option>
                      ))}
                  </select>
                )}
                <select
                  value={filterWorld}
                  onChange={(e) => setFilterWorld(e.target.value)}
                  className="border border-slate-200 rounded-xl px-2.5 py-1.5 bg-slate-50 font-bold"
                >
                  <option value="ALL">Semua Dunia</option>
                  {worldOptions.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.emoji} {w.title}
                    </option>
                  ))}
                </select>
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value)}
                  className="border border-slate-200 rounded-xl px-2.5 py-1.5 bg-slate-50 font-bold"
                >
                  <option value="ALL">Semua Tipe</option>
                  <option value="choice">Pilihan Ganda</option>
                  <option value="balloon">Ketuk Balon</option>
                  <option value="multi">Pilih Banyak</option>
                  <option value="truefalse">Benar / Salah</option>
                  <option value="order">Mengurutkan</option>
                  <option value="match">Memasangkan</option>
                </select>
              </div>
            </div>

            <div className="text-[11px] font-bold text-slate-500">
              Menampilkan {filteredBank.length} dari {questions.length} soal
            </div>

            {filteredBank.length === 0 ? (
              <div className="py-10 text-center text-slate-400 italic border-2 border-dashed border-slate-200 rounded-2xl">
                Tidak ada soal yang cocok dengan filter saat ini.
              </div>
            ) : (
              <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
                {filteredBank.map((q) => {
                  const worldTitle =
                    worldOptions.find((w) => w.id === q.worldId)?.title || q.worldId
                  return (
                    <div
                      key={q.id}
                      className="p-3.5 rounded-2xl bg-slate-50 hover:bg-slate-100/80 border border-slate-200 flex items-center justify-between gap-3 transition"
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <span className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-xl shrink-0">
                          {q.emoji}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="font-black text-slate-800 line-clamp-2">
                            {q.prompt}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                            <span
                              className={`px-2 py-0.5 rounded-lg font-black text-[10px] ${
                                q.modeTema === 'FORMAL'
                                  ? 'bg-indigo-100 text-indigo-800'
                                  : 'bg-sky-100 text-sky-800'
                              }`}
                            >
                              {q.modeTema || 'BEBAS'}
                            </span>
                            <span className="px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold text-[10px]">
                              {q.jenjang || 'UMUM'}
                              {q.kelas && q.kelas !== 'SEMUA' ? ` • ${q.kelas}` : ''}
                            </span>
                            <span className="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-900 font-bold text-[10px]">
                              {q.mataPelajaran || 'Umum'}
                            </span>
                            <span className="px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                              {worldTitle} • Lv {q.level}
                            </span>
                            <span className="px-2 py-0.5 rounded-lg bg-purple-100 text-purple-800 font-bold text-[10px]">
                              {q.type || 'choice'}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingQuestion(q)
                            setQuestionModalOpen(true)
                          }}
                          className="px-2.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                          title="Edit soal"
                        >
                          <Edit3 size={14} />
                          <span className="hidden sm:inline">Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteQuestion(q)}
                          className="p-2 text-rose-600 hover:bg-rose-50 rounded-xl cursor-pointer"
                          title="Hapus soal"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: MASTER KURIKULUM & DUNIA / KERAJAAN (RELASIONAL) */}
      {tab === 'kurikulum' && (
        <div className="space-y-4 text-xs">
          {/* Master Dunia / Kerajaan (Group 1) */}
          <div className="bg-white rounded-3xl border-2 border-indigo-200 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-black text-sm text-indigo-950">
                  🏰 Master Dunia / Kerajaan (Group 1)
                </div>
                <p className="text-[11px] text-slate-500">
                  Buat Dunia/Kerajaan belajar sebanyak yang diinginkan. Di dalam tiap Dunia bisa berisi banyak Level (1..∞), Mata Pelajaran, dan Kelas.
                </p>
              </div>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                const theme = WORLD_THEMES[newWorldThemeIdx] || WORLD_THEMES[0]
                try {
                  await gameApi.createWorld({
                    title: newWorldTitle,
                    subtitle: newWorldSubtitle || 'Petualangan belajar seru!',
                    emoji: newWorldEmoji || '🏰',
                    gradient: theme.gradient,
                    badge_bg: theme.badgeBg,
                  })
                  setNewWorldTitle('')
                  setNewWorldSubtitle('')
                  setNewWorldEmoji('🏰')
                  loadKingdomData()
                } catch (err: any) {
                  alert(err?.message || 'Gagal menambah dunia')
                }
              }}
              className="grid grid-cols-1 sm:grid-cols-5 gap-2.5"
            >
              <input
                type="text"
                value={newWorldEmoji}
                onChange={(e) => setNewWorldEmoji(e.target.value)}
                placeholder="Emoji"
                className="border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 text-center"
              />
              <input
                type="text"
                required
                value={newWorldTitle}
                onChange={(e) => setNewWorldTitle(e.target.value)}
                placeholder="Nama Dunia (mis. Kerajaan Perkalian) *"
                className="sm:col-span-2 border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 font-bold"
              />
              <input
                type="text"
                value={newWorldSubtitle}
                onChange={(e) => setNewWorldSubtitle(e.target.value)}
                placeholder="Deskripsi singkat"
                className="border border-slate-200 rounded-xl px-3 py-2 bg-slate-50"
              />
              <select
                value={newWorldThemeIdx}
                onChange={(e) => setNewWorldThemeIdx(Number(e.target.value))}
                className="border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 font-bold"
              >
                {WORLD_THEMES.map((t, idx) => (
                  <option key={t.label} value={idx}>
                    🎨 {t.label}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="sm:col-span-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black cursor-pointer"
              >
                + Tambah Dunia / Kerajaan Baru
              </button>
            </form>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5 pt-1">
              {masterWorlds.map((w) => (
                <div
                  key={w.id}
                  className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-black text-slate-800 truncate">
                      {w.emoji} {w.title}
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">kode: {w.id}</div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!confirm(`Hapus dunia "${w.title}"?`)) return
                      try {
                        await gameApi.deleteWorld(w.id)
                        loadKingdomData()
                      } catch (err: any) {
                        alert(err?.message || 'Gagal menghapus dunia')
                      }
                    }}
                    className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer shrink-0"
                    title="Hapus dunia"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Master Jenjang / Sekolah */}
          <div className="bg-white rounded-3xl border-2 border-slate-200 p-5 space-y-3">
            <div className="font-black text-sm text-slate-800">🏫 Master Jenjang / Sekolah</div>
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                try {
                  await gameApi.createJenjang(newJenjangKode, newJenjangNama)
                  setNewJenjangKode('')
                  setNewJenjangNama('')
                  loadKingdomData()
                } catch (err: any) {
                  alert(err?.message || 'Gagal menambah jenjang')
                }
              }}
              className="space-y-2"
            >
              <input
                type="text"
                required
                value={newJenjangKode}
                onChange={(e) => setNewJenjangKode(e.target.value)}
                placeholder="Kode (mis. PAUD / KULIAH)"
                className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 font-bold"
              />
              <input
                type="text"
                required
                value={newJenjangNama}
                onChange={(e) => setNewJenjangNama(e.target.value)}
                placeholder="Nama (mis. Perguruan Tinggi)"
                className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-slate-50"
              />
              <button
                type="submit"
                className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black cursor-pointer"
              >
                + Tambah Jenjang
              </button>
            </form>
            <div className="space-y-1.5 max-h-56 overflow-y-auto pt-1">
              {masterJenjang.map((j) => (
                <div
                  key={j.id}
                  className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between"
                >
                  <span className="font-black text-slate-800">{j.kode}</span>
                  <span className="text-slate-500">{j.nama}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Master Kelas (Berelasi ke Jenjang) */}
          <div className="bg-white rounded-3xl border-2 border-slate-200 p-5 space-y-3">
            <div className="font-black text-sm text-slate-800">🎓 Master Kelas (Relasi Jenjang)</div>
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                if (!newKelasJenjangId) return
                try {
                  await gameApi.createKelas(newKelasJenjangId, newKelasNama)
                  setNewKelasNama('')
                  loadKingdomData()
                } catch (err: any) {
                  alert(err?.message || 'Gagal menambah kelas')
                }
              }}
              className="space-y-2"
            >
              <select
                value={newKelasJenjangId}
                onChange={(e) => setNewKelasJenjangId(Number(e.target.value))}
                className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 font-bold"
              >
                {masterJenjang.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.kode} — {j.nama}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                value={newKelasNama}
                onChange={(e) => setNewKelasNama(e.target.value)}
                placeholder="Nama Kelas (mis. Kelas 13)"
                className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-slate-50"
              />
              <button
                type="submit"
                className="w-full py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black cursor-pointer"
              >
                + Tambah Kelas
              </button>
            </form>
            <div className="space-y-1.5 max-h-56 overflow-y-auto pt-1">
              {masterKelas.map((k) => {
                const jKode = masterJenjang.find((j) => j.id === k.jenjang_id)?.kode || '-'
                return (
                  <div
                    key={k.id}
                    className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between"
                  >
                    <span className="font-bold text-slate-800">{k.nama}</span>
                    <span className="px-2 py-0.5 rounded-lg bg-indigo-100 text-indigo-800 font-bold text-[10px]">
                      {jKode}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Master Mata Pelajaran */}
          <div className="bg-white rounded-3xl border-2 border-slate-200 p-5 space-y-3">
            <div className="font-black text-sm text-slate-800">📘 Master Mata Pelajaran</div>
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                try {
                  await gameApi.createMapel(newMapelNama, newMapelIkon, newMapelFormal)
                  setNewMapelNama('')
                  loadKingdomData()
                } catch (err: any) {
                  alert(err?.message || 'Gagal menambah mata pelajaran')
                }
              }}
              className="space-y-2"
            >
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newMapelIkon}
                  onChange={(e) => setNewMapelIkon(e.target.value)}
                  className="w-14 text-center border border-slate-200 rounded-xl px-2 py-2 bg-slate-50"
                />
                <input
                  type="text"
                  required
                  value={newMapelNama}
                  onChange={(e) => setNewMapelNama(e.target.value)}
                  placeholder="Nama Mapel (mis. Coding / Fiqih)"
                  className="flex-1 border border-slate-200 rounded-xl px-3 py-2 bg-slate-50"
                />
              </div>
              <label className="flex items-center gap-2 text-slate-600 font-bold">
                <input
                  type="checkbox"
                  checked={newMapelFormal}
                  onChange={(e) => setNewMapelFormal(e.target.checked)}
                />
                <span>Termasuk Kurikulum Formal</span>
              </label>
              <button
                type="submit"
                className="w-full py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-900 font-black cursor-pointer"
              >
                + Tambah Mapel
              </button>
            </form>
            <div className="space-y-1.5 max-h-56 overflow-y-auto pt-1">
              {masterMapel.map((m) => (
                <div
                  key={m.id}
                  className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between"
                >
                  <span className="font-bold text-slate-800">
                    {m.ikon} {m.nama}
                  </span>
                  <span className="text-[10px] font-bold text-slate-500">
                    {m.is_formal ? 'Formal' : 'Bebas'}
                  </span>
                </div>
              ))}
            </div>
          </div>
          </div>
        </div>
      )}

      <QuestionFormModal
        open={questionModalOpen}
        editingQuestion={editingQuestion}
        worlds={worldOptions}
        masterJenjang={masterJenjang}
        masterKelas={masterKelas}
        masterMapel={masterMapel}
        onClose={() => setQuestionModalOpen(false)}
        onSaved={handleQuestionSaved}
      />

      <PromptGeneratorModal
        open={promptModalOpen}
        onClose={() => setPromptModalOpen(false)}
        onProceedToImport={() => {
          setPromptModalOpen(false)
          setImportModalOpen(true)
        }}
      />

      <QuestionImportModal
        open={importModalOpen}
        questions={questions}
        onClose={() => setImportModalOpen(false)}
        onImported={onQuestionsChange}
      />
    </div>
  )
}

