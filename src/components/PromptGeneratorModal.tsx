import React, { useEffect, useMemo, useState } from 'react'
import { ArrowRight, Check, Copy, Sparkles, Wand2, X, AlertCircle } from 'lucide-react'
import {
  gameApi,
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
  type QuestionType,
  type WorldId,
} from '../data/questions'

const TYPE_META: Array<{
  id: QuestionType
  label: string
  rule: string
  sample: (ctx: {
    mode: ModeTema
    jenjang: string
    kelas: string
    mapel: string
    worldId: WorldId
    level: number
  }) => Record<string, unknown>
}> = [
  {
    id: 'choice',
    label: '📝 Pilihan Ganda',
    rule: '"type": "choice" -> wajib "options" (array 4 string) dan "correct_index" (0..3).',
    sample: (c) => ({
      mode_tema: c.mode,
      jenjang: c.jenjang,
      kelas: c.kelas,
      mata_pelajaran: c.mapel,
      world_id: c.worldId,
      level: c.level,
      type: 'choice',
      emoji: '📘',
      prompt: 'Contoh pertanyaan pilihan ganda singkat?',
      options: ['Opsi A', 'Opsi B (benar)', 'Opsi C', 'Opsi D'],
      correct_index: 1,
      explanation: 'Penjelasan singkat jawaban benar.',
    }),
  },
  {
    id: 'balloon',
    label: '🎈 Ketuk Balon',
    rule: '"type": "balloon" -> wajib "options" (array 4 jawaban singkat) dan "correct_index" (0..3).',
    sample: (c) => ({
      mode_tema: c.mode,
      jenjang: c.jenjang,
      kelas: c.kelas,
      mata_pelajaran: c.mapel,
      world_id: c.worldId,
      level: c.level,
      type: 'balloon',
      emoji: '🎈',
      prompt: 'Ketuk balon dengan jawaban yang paling tepat!',
      options: ['10', '12', '14', '16'],
      correct_index: 1,
      explanation: 'Penjelasan singkat jawaban balon.',
    }),
  },
  {
    id: 'multi',
    label: '☑️ Pilih Banyak',
    rule: '"type": "multi" -> wajib "options" (4 opsi) dan "correct_indices" (array index 0-based, minimal 2 jawaban benar).',
    sample: (c) => ({
      mode_tema: c.mode,
      jenjang: c.jenjang,
      kelas: c.kelas,
      mata_pelajaran: c.mapel,
      world_id: c.worldId,
      level: c.level,
      type: 'multi',
      emoji: '☑️',
      prompt: 'Pilih lebih dari satu jawaban yang benar!',
      options: ['Benar 1', 'Salah 1', 'Benar 2', 'Salah 2'],
      correct_indices: [0, 2],
      explanation: 'Penjelasan mengapa dua opsi tersebut benar.',
    }),
  },
  {
    id: 'truefalse',
    label: '✅ Benar / Salah',
    rule: '"type": "truefalse" -> wajib "options": ["Benar", "Salah"] dan "correct_index" (0 = Benar, 1 = Salah).',
    sample: (c) => ({
      mode_tema: c.mode,
      jenjang: c.jenjang,
      kelas: c.kelas,
      mata_pelajaran: c.mapel,
      world_id: c.worldId,
      level: c.level,
      type: 'truefalse',
      emoji: '✅',
      prompt: 'Benar atau Salah: Tuliskan pernyataan singkat di sini.',
      options: ['Benar', 'Salah'],
      correct_index: 0,
      explanation: 'Penjelasan singkat mengapa pernyataan benar/salah.',
    }),
  },
  {
    id: 'order',
    label: '🔢 Mengurutkan',
    rule: '"type": "order" -> wajib "order_items" (array 3-4 string dalam URUTAN YANG BENAR dari awal ke akhir).',
    sample: (c) => ({
      mode_tema: c.mode,
      jenjang: c.jenjang,
      kelas: c.kelas,
      mata_pelajaran: c.mapel,
      world_id: c.worldId,
      level: c.level,
      type: 'order',
      emoji: '🔢',
      prompt: 'Urutkan dari yang paling awal ke akhir!',
      order_items: ['Langkah 1', 'Langkah 2', 'Langkah 3'],
      explanation: 'Penjelasan urutan yang benar.',
    }),
  },
  {
    id: 'match',
    label: '🧩 Memasangkan',
    rule: '"type": "match" -> wajib "match_pairs" (array 3 objek {"left": "...", "right": "..."} yang berpasangan tepat).',
    sample: (c) => ({
      mode_tema: c.mode,
      jenjang: c.jenjang,
      kelas: c.kelas,
      mata_pelajaran: c.mapel,
      world_id: c.worldId,
      level: c.level,
      type: 'match',
      emoji: '🧩',
      prompt: 'Cocokkan pasangan di kiri dengan kanan!',
      match_pairs: [
        { left: 'Item Kiri 1', right: 'Pasangan 1' },
        { left: 'Item Kiri 2', right: 'Pasangan 2' },
        { left: 'Item Kiri 3', right: 'Pasangan 3' },
      ],
      explanation: 'Penjelasan singkat pasangan.',
    }),
  },
]

function suggestWorldForMapel(mapel: string): WorldId {
  const lower = mapel.toLowerCase()
  if (lower.includes('matematika') || lower.includes('berhitung')) return 'berhitung'
  if (lower.includes('ipa') || lower.includes('alam') || lower.includes('ips')) return 'alam'
  if (lower.includes('hijaiyah') || lower.includes('bahasa')) return 'hijaiyah'
  if (lower.includes('pai') || lower.includes('agama') || lower.includes('akhlak')) return 'akhlak'
  return 'berhitung'
}

interface PromptGeneratorModalProps {
  open: boolean
  onClose: () => void
  onProceedToImport: () => void
}

export const PromptGeneratorModal: React.FC<PromptGeneratorModalProps> = ({
  open,
  onClose,
  onProceedToImport,
}) => {
  const [masterJenjang, setMasterJenjang] = useState<MasterJenjang[]>([])
  const [masterKelas, setMasterKelas] = useState<MasterKelas[]>([])
  const [masterMapel, setMasterMapel] = useState<MasterMapel[]>([])
  const [masterWorlds, setMasterWorlds] = useState<MasterWorld[]>([])

  const [count, setCount] = useState(10)
  const [modeTema, setModeTema] = useState<ModeTema>('FORMAL')
  const [jenjang, setJenjang] = useState<string>('SD')
  const [kelas, setKelas] = useState<string>('Kelas 3')
  const [mataPelajaran, setMataPelajaran] = useState<string>('Matematika')
  const [worldId, setWorldId] = useState<WorldId>('berhitung')
  const [levelStart, setLevelStart] = useState<number>(1)
  const [levelEnd, setLevelEnd] = useState<number>(1)
  const [selectedTypes, setSelectedTypes] = useState<QuestionType[]>([
    'choice',
    'balloon',
    'multi',
    'truefalse',
  ])
  const [topic, setTopic] = useState('')
  const [styleNote, setStyleNote] = useState(
    'Bahasa ramah anak, kalimat pendek & jelas, gunakan emoji yang sesuai.'
  )
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!open) return
    gameApi
      .getCurriculum()
      .then((curr) => {
        if (curr) {
          setMasterJenjang(curr.jenjang || [])
          setMasterKelas(curr.kelas || [])
          setMasterMapel(curr.mapel || [])
          setMasterWorlds(curr.worlds || [])
        }
      })
      .catch(() => {})
  }, [open])

  const formalJenjangList = useMemo(() => {
    if (masterJenjang.length > 0) {
      return masterJenjang.filter((j) => j.kode !== 'UMUM')
    }
    return [
      { id: 2, kode: 'TK', nama: 'TK / PAUD', urutan: 1 },
      { id: 3, kode: 'SD', nama: 'SD / MI', urutan: 2 },
      { id: 4, kode: 'SMP', nama: 'SMP / MTs', urutan: 3 },
      { id: 5, kode: 'SMA', nama: 'SMA / MA / SMK', urutan: 4 },
    ]
  }, [masterJenjang])

  const kelasOptionsForJenjang = useMemo(() => {
    if (modeTema === 'BEBAS') return ['SEMUA']
    const mj = masterJenjang.find((j) => j.kode === jenjang)
    if (mj && masterKelas.length > 0) {
      const fromDb = masterKelas
        .filter((k) => k.jenjang_id === mj.id && k.nama.toUpperCase() !== 'SEMUA')
        .map((k) => k.nama)
      if (fromDb.length > 0) return fromDb
    }
    return (KELAS_BY_JENJANG[jenjang as JenjangSekolah] || []).filter(
      (k) => k.toUpperCase() !== 'SEMUA'
    )
  }, [modeTema, jenjang, masterJenjang, masterKelas])

  const mapelOptions = useMemo(() => {
    if (masterMapel.length > 0) return masterMapel.map((m) => m.nama)
    return MAPEL_OPTIONS
  }, [masterMapel])

  const worldOptions = useMemo(
    () =>
      mergeWorldCatalog(
        masterWorlds.map((w) => ({
          id: w.id,
          title: w.title,
          subtitle: w.subtitle,
          emoji: w.emoji,
          gradient: w.gradient,
          badgeBg: w.badge_bg,
        }))
      ),
    [masterWorlds]
  )

  const isFormalMissingKelas =
    modeTema === 'FORMAL' && (!kelas.trim() || kelas.trim().toUpperCase() === 'SEMUA')

  const activeTypes: QuestionType[] =
    selectedTypes.length > 0 ? selectedTypes : ['choice']

  const safeLevelEnd = Math.max(levelStart, levelEnd)

  const generatedPrompt = useMemo(() => {
    const targetJenjang = modeTema === 'BEBAS' ? 'UMUM' : jenjang
    const targetKelas = modeTema === 'BEBAS' ? 'SEMUA' : kelas
    const activeMetas = TYPE_META.filter((m) => activeTypes.includes(m.id))
    const sampleArr = activeMetas.map((m, idx) =>
      m.sample({
        mode: modeTema,
        jenjang: targetJenjang,
        kelas: targetKelas,
        mapel: mataPelajaran,
        worldId,
        level:
          safeLevelEnd > levelStart
            ? levelStart + (idx % (safeLevelEnd - levelStart + 1))
            : levelStart,
      })
    )

    const formalClassRule =
      modeTema === 'FORMAL'
        ? `- WAJIB isi "kelas": "${targetKelas}" pada SETIAP objek soal. DILARANG mengosongkan "kelas" atau mengisi "SEMUA" karena ini soal kurikulum FORMAL!`
        : `- Isi "kelas": "SEMUA" pada setiap objek soal.`

    const levelRule =
      safeLevelEnd > levelStart
        ? `- "level": bagikan secara merata dari level ${levelStart} sampai level ${safeLevelEnd} (berurutan dari mudah ke menantang).`
        : `- "level": ${levelStart}`

    return [
      `Buatkan tepat ${count} soal edukasi anak dalam format JSON array valid untuk aplikasi game belajar.`,
      '',
      '=== TARGET KURIKULUM & METADATA (WAJIB SAMA DI SETIAP SOAL) ===',
      `- "mode_tema": "${modeTema}"`,
      `- "jenjang": "${targetJenjang}"`,
      formalClassRule,
      `- "mata_pelajaran": "${mataPelajaran}"`,
      `- "world_id": "${worldId}"`,
      levelRule,
      topic.trim() ? `- Topik / Materi Khusus: ${topic.trim()}` : '- Topik: Materi inti sesuai jenjang & kelas tersebut (bervariasi dan tidak berulang).',
      styleNote.trim() ? `- Gaya Bahasa: ${styleNote.trim()}` : '',
      '',
      '=== TIPE SOAL YANG DIGUNAKAN (VARIASIKAN SECARA MERATA) ===',
      ...activeMetas.map((m) => `- ${m.rule}`),
      '',
      '=== ATURAN KETAT FORMAT OUTPUT ===',
      '1. Balas HANYA dengan 1 blok kode ```json berisi array JSON [...] tanpa teks pembuka atau penutup.',
      '2. Setiap soal wajib memiliki field: "mode_tema", "jenjang", "kelas", "mata_pelajaran", "world_id", "level", "type", "emoji", "prompt", "explanation", serta field jawaban sesuai tipenya.',
      '3. Pastikan "correct_index" / "correct_indices" menggunakan indeks berbasis 0 (0 = opsi pertama) dan jawabannya 100% akurat secara keilmuan.',
      '4. Jangan sertakan field "id".',
      '',
      '=== CONTOH STRUKTUR JSON ===',
      '```json',
      JSON.stringify(sampleArr, null, 2),
      '```',
    ]
      .filter(Boolean)
      .join('\n')
  }, [count, modeTema, jenjang, kelas, mataPelajaran, worldId, levelStart, safeLevelEnd, activeTypes, topic, styleNote])

  if (!open) return null

  const handleModeChange = (nextMode: ModeTema) => {
    setModeTema(nextMode)
    if (nextMode === 'BEBAS') {
      setJenjang('UMUM')
      setKelas('SEMUA')
    } else {
      const nextJenjang = jenjang === 'UMUM' ? formalJenjangList[1]?.kode || 'SD' : jenjang
      setJenjang(nextJenjang)
      const mj = masterJenjang.find((j) => j.kode === nextJenjang)
      const dbClasses =
        mj && masterKelas.length > 0
          ? masterKelas
              .filter((k) => k.jenjang_id === mj.id && k.nama.toUpperCase() !== 'SEMUA')
              .map((k) => k.nama)
          : []
      const fallbackClasses = (KELAS_BY_JENJANG[nextJenjang as JenjangSekolah] || []).filter(
        (k) => k.toUpperCase() !== 'SEMUA'
      )
      setKelas(dbClasses[0] || fallbackClasses[0] || '')
    }
  }

  const handleJenjangChange = (nextJenjang: string) => {
    setJenjang(nextJenjang)
    if (modeTema === 'FORMAL') {
      const mj = masterJenjang.find((j) => j.kode === nextJenjang)
      const dbClasses =
        mj && masterKelas.length > 0
          ? masterKelas
              .filter((k) => k.jenjang_id === mj.id && k.nama.toUpperCase() !== 'SEMUA')
              .map((k) => k.nama)
          : []
      const fallbackClasses = (KELAS_BY_JENJANG[nextJenjang as JenjangSekolah] || []).filter(
        (k) => k.toUpperCase() !== 'SEMUA'
      )
      setKelas(dbClasses[0] || fallbackClasses[0] || '')
    }
  }

  const toggleType = (t: QuestionType) => {
    setSelectedTypes((prev) => {
      if (prev.includes(t)) {
        return prev.length > 1 ? prev.filter((item) => item !== t) : prev
      }
      return [...prev, t]
    })
  }

  const handleCopyPrompt = async () => {
    if (isFormalMissingKelas) return
    try {
      await navigator.clipboard.writeText(generatedPrompt)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      alert('Gagal menyalin otomatis. Silakan blok teks prompt dan tekan Ctrl+C.')
    }
  }

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[92vh] flex flex-col shadow-2xl border-2 border-amber-200 animate-pop overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Wand2 size={22} className="text-amber-100" />
            <div>
              <h3 className="font-black text-base">Buat Prompt AI Pembuat Soal</h3>
              <p className="text-[11px] text-amber-100">
                Atur target soal → salin prompt ke ChatGPT / Gemini → salin hasil JSON → masuk ke Impor JSON.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 overflow-y-auto text-xs flex-1">
          {/* Baris 1: Jumlah Soal & Mode & Jenjang & Kelas */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="font-bold block mb-1">Jumlah Soal</label>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={count}
                  onChange={(e) => setCount(Math.max(1, Math.min(100, Number(e.target.value) || 1)))}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 font-black"
                />
                {[10, 20].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setCount(n)}
                    className={`px-2 py-2 rounded-xl font-black border cursor-pointer ${
                      count === n
                        ? 'bg-amber-400 border-amber-500 text-slate-900'
                        : 'bg-slate-100 border-slate-200 text-slate-600'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="font-bold block mb-1">Model Tema</label>
              <select
                value={modeTema}
                onChange={(e) => handleModeChange(e.target.value as ModeTema)}
                className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 font-bold"
              >
                <option value="FORMAL">🏫 Formal (Sekolah)</option>
                <option value="BEBAS">🎈 Bebas (Umum)</option>
              </select>
            </div>

            <div>
              <label className="font-bold block mb-1">Jenjang</label>
              <select
                disabled={modeTema === 'BEBAS'}
                value={modeTema === 'BEBAS' ? 'UMUM' : jenjang}
                onChange={(e) => handleJenjangChange(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 font-bold disabled:opacity-50"
              >
                {modeTema === 'BEBAS' ? (
                  <option value="UMUM">Umum</option>
                ) : (
                  formalJenjangList.map((j) => (
                    <option key={j.kode} value={j.kode}>
                      {j.kode} — {j.nama}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="font-bold block mb-1">
                Kelas{' '}
                {modeTema === 'FORMAL' && (
                  <span className="text-rose-600 font-black">* (Wajib)</span>
                )}
              </label>
              <select
                disabled={modeTema === 'BEBAS'}
                value={modeTema === 'BEBAS' ? 'SEMUA' : kelas}
                onChange={(e) => setKelas(e.target.value)}
                className={`w-full border rounded-xl px-3 py-2 font-bold disabled:opacity-50 ${
                  isFormalMissingKelas
                    ? 'border-rose-400 bg-rose-50 text-rose-800'
                    : 'border-slate-200 bg-slate-50'
                }`}
              >
                {modeTema === 'BEBAS' ? (
                  <option value="SEMUA">Semua</option>
                ) : kelasOptionsForJenjang.length === 0 ? (
                  <option value="">-- Belum ada kelas --</option>
                ) : (
                  kelasOptionsForJenjang.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          {isFormalMissingKelas && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 font-bold flex items-center gap-2">
              <AlertCircle size={16} className="shrink-0" />
              <span>
                Mode Formal wajib memilih kelas spesifik. Tambahkan kelas di Master Kurikulum jika daftar kelas masih kosong.
              </span>
            </div>
          )}

          {/* Baris 2: Mapel, Pulau, Level */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="font-bold block mb-1">Mata Pelajaran</label>
              <select
                value={mataPelajaran}
                onChange={(e) => {
                  const val = e.target.value
                  setMataPelajaran(val)
                  setWorldId(suggestWorldForMapel(val))
                }}
                className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 font-bold"
              >
                {mapelOptions.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-bold block mb-1">Dunia / Kerajaan Target</label>
              <select
                value={worldId}
                onChange={(e) => setWorldId(e.target.value as WorldId)}
                className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 font-bold"
              >
                {worldOptions.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.emoji} {w.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-bold block mb-1">Rentang Level (1..∞)</label>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={1}
                  value={levelStart}
                  onChange={(e) => {
                    const v = Math.max(1, Number(e.target.value) || 1)
                    setLevelStart(v)
                    if (levelEnd < v) setLevelEnd(v)
                  }}
                  title="Level awal"
                  className="w-full border border-slate-200 rounded-xl px-2.5 py-2 bg-slate-50 font-bold text-center"
                />
                <span className="text-slate-400 font-black">s/d</span>
                <input
                  type="number"
                  min={levelStart}
                  value={levelEnd}
                  onChange={(e) =>
                    setLevelEnd(Math.max(levelStart, Number(e.target.value) || levelStart))
                  }
                  title="Level akhir (tidak dibatasi)"
                  className="w-full border border-slate-200 rounded-xl px-2.5 py-2 bg-slate-50 font-bold text-center"
                />
              </div>
            </div>
          </div>

          {/* Baris 3: Pilih Tipe Soal */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="font-bold">Tipe Soal yang Diminta ke AI</label>
              <button
                type="button"
                onClick={() => setSelectedTypes(TYPE_META.map((m) => m.id))}
                className="text-[11px] font-black text-indigo-600 hover:underline cursor-pointer"
              >
                Pilih Semua 6 Tipe
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {TYPE_META.map((t) => {
                const active = selectedTypes.includes(t.id)
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => toggleType(t.id)}
                    className={`px-3 py-1.5 rounded-xl border-2 font-bold transition cursor-pointer ${
                      active
                        ? 'bg-amber-100 border-amber-500 text-amber-950'
                        : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'
                    }`}
                  >
                    {t.label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Baris 4: Topik Khusus & Catatan Gaya */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-bold block mb-1">Topik / Bab Khusus (Opsional)</label>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Misal: Perkalian 1-10 & soal cerita uang"
                className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-slate-50"
              />
            </div>
            <div>
              <label className="font-bold block mb-1">Gaya Bahasa / Catatan AI</label>
              <input
                type="text"
                value={styleNote}
                onChange={(e) => setStyleNote(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-slate-50"
              />
            </div>
          </div>

          {/* Preview Prompt Siap Salin */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="font-black text-slate-800 flex items-center gap-1.5">
                <Sparkles size={14} className="text-amber-500" />
                <span>Prompt Siap Salin (Preview)</span>
              </label>
              <button
                type="button"
                disabled={isFormalMissingKelas}
                onClick={handleCopyPrompt}
                className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-500 disabled:opacity-40 text-slate-900 font-black flex items-center gap-1.5 cursor-pointer"
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                <span>{copied ? 'Tersalin!' : 'Salin Prompt'}</span>
              </button>
            </div>
            <textarea
              readOnly
              rows={9}
              value={generatedPrompt}
              className="w-full font-mono text-[11px] border-2 border-amber-200 rounded-2xl p-3 bg-amber-50/40 text-slate-800 outline-none"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
          >
            Tutup
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isFormalMissingKelas}
              onClick={handleCopyPrompt}
              className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-500 disabled:opacity-40 text-slate-900 font-black text-xs flex items-center gap-1.5 cursor-pointer"
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
              <span>{copied ? 'Prompt Tersalin!' : '1. Salin Prompt'}</span>
            </button>
            <button
              type="button"
              onClick={onProceedToImport}
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <span>2. Buka Impor JSON</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

