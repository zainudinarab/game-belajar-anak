import React, { useEffect, useMemo, useState } from 'react'
import { Edit3, Plus, Trash2, X } from 'lucide-react'
import {
  gameApi,
  getToken,
  mapApiQuestion,
  type MasterJenjang,
  type MasterKelas,
  type MasterMapel,
} from '../api/client'
import {
  KELAS_BY_JENJANG,
  MAPEL_OPTIONS,
  type JenjangSekolah,
  type MatchPair,
  type ModeTema,
  type Question,
  type QuestionType,
  type WorldId,
  type WorldInfo,
} from '../data/questions'

interface QuestionFormModalProps {
  open: boolean
  editingQuestion: Question | null
  worlds: WorldInfo[]
  masterJenjang?: MasterJenjang[]
  masterKelas?: MasterKelas[]
  masterMapel?: MasterMapel[]
  onClose: () => void
  onSaved: (savedQuestion: Question, isEdit: boolean) => void
}

interface FormState {
  mode_tema: ModeTema
  jenjang: JenjangSekolah
  kelas: string
  mata_pelajaran: string
  world_id: WorldId
  level: number
  type: QuestionType
  emoji: string
  prompt: string
  opt0: string
  opt1: string
  opt2: string
  opt3: string
  correctIndex: number
  correctIndices: number[]
  orderItems: string[]
  matchPairs: MatchPair[]
  explanation: string
}

function buildInitialForm(q: Question | null, worlds: WorldInfo[]): FormState {
  if (!q) {
    return {
      mode_tema: 'FORMAL',
      jenjang: 'SD',
      kelas: 'Kelas 2',
      mata_pelajaran: 'Matematika',
      world_id: worlds[0]?.id || 'berhitung',
      level: 1,
      type: 'choice',
      emoji: '📘',
      prompt: '',
      opt0: '',
      opt1: '',
      opt2: '',
      opt3: '',
      correctIndex: 0,
      correctIndices: [0],
      orderItems: ['', '', '', ''],
      matchPairs: [
        { left: '', right: '' },
        { left: '', right: '' },
        { left: '', right: '' },
      ],
      explanation: '',
    }
  }

  const qType = (q.type || 'choice') as QuestionType
  const opts = q.options || []
  return {
    mode_tema: (q.modeTema || 'BEBAS') as ModeTema,
    jenjang: (q.jenjang || 'UMUM') as JenjangSekolah,
    kelas: q.kelas || (q.modeTema === 'FORMAL' ? 'Kelas 1' : 'SEMUA'),
    mata_pelajaran: q.mataPelajaran || 'Umum',
    world_id: q.worldId || worlds[0]?.id || 'berhitung',
    level: q.level || 1,
    type: qType,
    emoji: q.emoji || '📘',
    prompt: q.prompt || '',
    opt0: opts[0] || '',
    opt1: opts[1] || '',
    opt2: opts[2] || '',
    opt3: opts[3] || '',
    correctIndex: q.correctIndex || 0,
    correctIndices: q.correctIndices && q.correctIndices.length > 0 ? q.correctIndices : [0],
    orderItems:
      q.orderItems && q.orderItems.length >= 2
        ? q.orderItems
        : ['', '', '', ''],
    matchPairs:
      q.matchPairs && q.matchPairs.length >= 2
        ? q.matchPairs
        : [
            { left: '', right: '' },
            { left: '', right: '' },
            { left: '', right: '' },
          ],
    explanation: q.explanation || '',
  }
}

export const QuestionFormModal: React.FC<QuestionFormModalProps> = ({
  open,
  editingQuestion,
  worlds,
  masterJenjang = [],
  masterKelas = [],
  masterMapel = [],
  onClose,
  onSaved,
}) => {
  const [form, setForm] = useState<FormState>(() => buildInitialForm(editingQuestion, worlds))
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (open) {
      setForm(buildInitialForm(editingQuestion, worlds))
    }
  }, [open, editingQuestion, worlds])

  const formalJenjangCodes = useMemo(() => {
    if (masterJenjang.length > 0) {
      return masterJenjang.filter((j) => j.kode !== 'UMUM').map((j) => j.kode)
    }
    return ['TK', 'SD', 'SMP', 'SMA']
  }, [masterJenjang])

  const kelasOptions = useMemo(() => {
    if (form.mode_tema === 'BEBAS') return ['SEMUA']
    const mj = masterJenjang.find((j) => j.kode === form.jenjang)
    if (mj && masterKelas.length > 0) {
      const dbList = masterKelas
        .filter((k) => k.jenjang_id === mj.id && k.nama.toUpperCase() !== 'SEMUA')
        .map((k) => k.nama)
      if (dbList.length > 0) return dbList
    }
    return (KELAS_BY_JENJANG[form.jenjang] || []).filter((k) => k.toUpperCase() !== 'SEMUA')
  }, [form.mode_tema, form.jenjang, masterJenjang, masterKelas])

  const mapelOptions = useMemo(() => {
    if (masterMapel.length > 0) return masterMapel.map((m) => m.nama)
    return MAPEL_OPTIONS
  }, [masterMapel])

  if (!open) return null

  const isEdit = Boolean(editingQuestion)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.prompt.trim()) return

    if (form.mode_tema === 'FORMAL' && (!form.kelas || form.kelas === 'SEMUA')) {
      alert('Mode Formal wajib memilih kelas spesifik!')
      return
    }

    const options = [form.opt0, form.opt1, form.opt2, form.opt3]
      .map((o) => o.trim())
      .filter(Boolean)
    const cleanOrder = form.orderItems.map((s) => s.trim()).filter(Boolean)
    const cleanPairs = form.matchPairs
      .map((p) => ({ left: p.left.trim(), right: p.right.trim() }))
      .filter((p) => p.left && p.right)

    if ((form.type === 'choice' || form.type === 'balloon' || form.type === 'multi') && options.length < 2) {
      alert('Minimal isi 2 pilihan jawaban!')
      return
    }
    const cleanMulti = form.correctIndices.filter((i) => i >= 0 && i < options.length)
    if (form.type === 'multi' && cleanMulti.length < 1) {
      alert('Centang minimal 1 jawaban benar!')
      return
    }
    if (form.type === 'order' && cleanOrder.length < 2) {
      alert('Minimal isi 2 item urutan!')
      return
    }
    if (form.type === 'match' && cleanPairs.length < 2) {
      alert('Minimal isi 2 pasangan kiri-kanan!')
      return
    }

    const finalOptions =
      form.type === 'truefalse'
        ? ['Benar', 'Salah']
        : form.type === 'choice' || form.type === 'balloon' || form.type === 'multi'
          ? options
          : []

    const finalCorrectIdx =
      form.type === 'truefalse'
        ? form.correctIndex === 1
          ? 1
          : 0
        : form.type === 'choice' || form.type === 'balloon'
          ? Math.min(form.correctIndex, options.length - 1)
          : 0

    const payload = {
      mode_tema: form.mode_tema,
      jenjang: (form.mode_tema === 'BEBAS' ? 'UMUM' : form.jenjang) as JenjangSekolah,
      kelas: form.mode_tema === 'BEBAS' ? 'SEMUA' : form.kelas,
      mata_pelajaran: form.mata_pelajaran,
      world_id: form.world_id,
      level: Math.max(1, Number(form.level) || 1),
      type: form.type,
      emoji: form.emoji.trim() || '📘',
      prompt: form.prompt.trim(),
      options_json: JSON.stringify(finalOptions),
      correct_index: finalCorrectIdx,
      correct_indices_json: JSON.stringify(form.type === 'multi' ? cleanMulti : []),
      order_items_json: JSON.stringify(form.type === 'order' ? cleanOrder : []),
      match_pairs_json: JSON.stringify(form.type === 'match' ? cleanPairs : []),
      explanation: form.explanation.trim() || 'Jawaban benar! Hebat!',
    }

    setSubmitting(true)
    try {
      if (getToken()) {
        const apiRes =
          isEdit && editingQuestion
            ? await gameApi.updateQuestion(editingQuestion.id, payload)
            : await gameApi.createQuestion(payload)
        onSaved(mapApiQuestion(apiRes), isEdit)
      } else {
        const localSaved: Question = {
          id: editingQuestion?.id || `local-${Date.now()}`,
          modeTema: payload.mode_tema,
          jenjang: payload.jenjang,
          kelas: payload.kelas,
          mataPelajaran: payload.mata_pelajaran,
          worldId: payload.world_id,
          level: payload.level,
          type: payload.type,
          emoji: payload.emoji,
          prompt: payload.prompt,
          options: finalOptions,
          correctIndex: finalCorrectIdx,
          correctIndices: form.type === 'multi' ? cleanMulti : undefined,
          orderItems: form.type === 'order' ? cleanOrder : undefined,
          matchPairs: form.type === 'match' ? cleanPairs : undefined,
          explanation: payload.explanation,
        }
        onSaved(localSaved, isEdit)
      }
      onClose()
    } catch (err: any) {
      alert(err?.message || 'Gagal menyimpan soal')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-3xl max-w-3xl w-full max-h-[92vh] flex flex-col shadow-2xl border-2 border-slate-200 animate-pop overflow-hidden"
      >
        {/* Header Modal */}
        <div
          className={`px-6 py-4 text-white flex items-center justify-between gap-3 ${
            isEdit
              ? 'bg-gradient-to-r from-indigo-600 to-purple-600'
              : 'bg-gradient-to-r from-emerald-500 to-teal-600'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {isEdit ? <Edit3 size={20} /> : <Plus size={22} />}
            <div>
              <h3 className="font-black text-base">
                {isEdit ? 'Edit Soal Bank Soal' : 'Tambah Soal Baru'}
              </h3>
              <p className="text-[11px] text-white/85">
                {isEdit
                  ? `Ubah isi, kelas, level, atau tipe soal (${editingQuestion?.id})`
                  : 'Mendukung semua 6 model permainan & level tak terbatas (1..∞).'}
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

        {/* Body Modal */}
        <div className="p-5 space-y-4 overflow-y-auto text-xs flex-1">
          {/* Baris 1: Kurikulum & Dunia */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div>
              <label className="font-bold block mb-1">Model Tema</label>
              <select
                value={form.mode_tema}
                onChange={(e) => {
                  const nextMode = e.target.value as ModeTema
                  const nextJenjang = (nextMode === 'BEBAS' ? 'UMUM' : 'SD') as JenjangSekolah
                  const nextKelasList =
                    nextMode === 'BEBAS'
                      ? ['SEMUA']
                      : (KELAS_BY_JENJANG[nextJenjang] || []).filter((k) => k !== 'SEMUA')
                  setForm({
                    ...form,
                    mode_tema: nextMode,
                    jenjang: nextJenjang,
                    kelas: nextKelasList[0] || 'SEMUA',
                  })
                }}
                className="w-full border border-slate-200 rounded-xl px-2.5 py-2 bg-slate-50 font-bold"
              >
                <option value="FORMAL">🏫 Formal</option>
                <option value="BEBAS">🎈 Bebas</option>
              </select>
            </div>

            <div>
              <label className="font-bold block mb-1">Jenjang</label>
              <select
                disabled={form.mode_tema === 'BEBAS'}
                value={form.mode_tema === 'BEBAS' ? 'UMUM' : form.jenjang}
                onChange={(e) => {
                  const nextJenjang = e.target.value as JenjangSekolah
                  const mj = masterJenjang.find((j) => j.kode === nextJenjang)
                  const dbList =
                    mj && masterKelas.length > 0
                      ? masterKelas
                          .filter((k) => k.jenjang_id === mj.id && k.nama.toUpperCase() !== 'SEMUA')
                          .map((k) => k.nama)
                      : []
                  const fallback = (KELAS_BY_JENJANG[nextJenjang] || []).filter(
                    (k) => k.toUpperCase() !== 'SEMUA'
                  )
                  setForm({
                    ...form,
                    jenjang: nextJenjang,
                    kelas: dbList[0] || fallback[0] || '',
                  })
                }}
                className="w-full border border-slate-200 rounded-xl px-2.5 py-2 bg-slate-50 font-bold disabled:opacity-50"
              >
                {form.mode_tema === 'BEBAS' ? (
                  <option value="UMUM">UMUM</option>
                ) : (
                  formalJenjangCodes.map((kode) => (
                    <option key={kode} value={kode}>
                      {kode}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="font-bold block mb-1">
                Kelas {form.mode_tema === 'FORMAL' && <span className="text-rose-600">*</span>}
              </label>
              <select
                disabled={form.mode_tema === 'BEBAS'}
                value={form.mode_tema === 'BEBAS' ? 'SEMUA' : form.kelas}
                onChange={(e) => setForm({ ...form, kelas: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-2.5 py-2 bg-slate-50 font-bold disabled:opacity-50"
              >
                {kelasOptions.map((k) => (
                  <option key={k} value={k}>
                    {k === 'SEMUA' ? 'Semua Kelas' : k}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-bold block mb-1">Mata Pelajaran</label>
              <select
                value={form.mata_pelajaran}
                onChange={(e) => setForm({ ...form, mata_pelajaran: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-2.5 py-2 bg-slate-50 font-bold"
              >
                {mapelOptions.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-bold block mb-1">Dunia / Kerajaan</label>
              <select
                value={form.world_id}
                onChange={(e) => setForm({ ...form, world_id: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-2.5 py-2 bg-slate-50 font-bold"
              >
                {worlds.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.emoji} {w.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Baris 2: Tipe, Level, Emoji, Pertanyaan */}
          <div className="grid grid-cols-1 sm:grid-cols-6 gap-3">
            <div className="sm:col-span-2">
              <label className="font-bold block mb-1">Model Soal</label>
              <select
                value={form.type}
                onChange={(e) =>
                  setForm({ ...form, type: e.target.value as QuestionType, correctIndex: 0 })
                }
                className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-amber-50 font-black text-amber-900"
              >
                <option value="choice">📝 Pilihan Ganda</option>
                <option value="balloon">🎈 Ketuk Balon</option>
                <option value="multi">☑️ Pilih Banyak</option>
                <option value="truefalse">✅ Benar / Salah</option>
                <option value="order">🔢 Mengurutkan</option>
                <option value="match">🧩 Memasangkan</option>
              </select>
            </div>
            <div>
              <label className="font-bold block mb-1">Level (1..∞)</label>
              <input
                type="number"
                min={1}
                value={form.level}
                onChange={(e) =>
                  setForm({ ...form, level: Math.max(1, Number(e.target.value) || 1) })
                }
                className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 font-bold"
              />
            </div>
            <div>
              <label className="font-bold block mb-1">Emoji</label>
              <input
                type="text"
                value={form.emoji}
                onChange={(e) => setForm({ ...form, emoji: e.target.value })}
                className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 text-center"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="font-bold block mb-1">Penjelasan Jawaban</label>
              <input
                type="text"
                value={form.explanation}
                onChange={(e) => setForm({ ...form, explanation: e.target.value })}
                placeholder="Muncul setelah anak menjawab"
                className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-slate-50"
              />
            </div>
          </div>

          {/* Pertanyaan */}
          <div>
            <label className="font-bold block mb-1">Pertanyaan Soal *</label>
            <textarea
              rows={2}
              required
              value={form.prompt}
              onChange={(e) => setForm({ ...form, prompt: e.target.value })}
              placeholder="Tulis pertanyaan yang jelas dan menarik untuk anak..."
              className="w-full border border-slate-200 rounded-2xl px-3 py-2.5 bg-slate-50 font-semibold"
            />
          </div>

          {/* Input Dinamis sesuai Tipe Soal */}
          {(form.type === 'choice' || form.type === 'balloon' || form.type === 'multi') && (
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {[
                  { idx: 0, label: 'Pilihan A *', key: 'opt0' as const, req: true },
                  { idx: 1, label: 'Pilihan B *', key: 'opt1' as const, req: true },
                  { idx: 2, label: 'Pilihan C (opsional)', key: 'opt2' as const, req: false },
                  { idx: 3, label: 'Pilihan D (opsional)', key: 'opt3' as const, req: false },
                ].map((item) => (
                  <div key={item.idx} className="space-y-1">
                    <input
                      type="text"
                      required={item.req}
                      placeholder={item.label}
                      value={form[item.key]}
                      onChange={(e) => setForm({ ...form, [item.key]: e.target.value })}
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-white"
                    />
                    {form.type === 'multi' && (
                      <label className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 px-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.correctIndices.includes(item.idx)}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? [...form.correctIndices, item.idx]
                              : form.correctIndices.filter((i) => i !== item.idx)
                            setForm({ ...form, correctIndices: next })
                          }}
                        />
                        <span>Jawaban Benar</span>
                      </label>
                    )}
                  </div>
                ))}
              </div>

              {(form.type === 'choice' || form.type === 'balloon') && (
                <div className="flex items-center gap-3">
                  <label className="font-black text-slate-700">Kunci Jawaban Benar:</label>
                  <select
                    value={form.correctIndex}
                    onChange={(e) => setForm({ ...form, correctIndex: Number(e.target.value) })}
                    className="border border-slate-200 rounded-xl px-3 py-2 bg-white font-black"
                  >
                    <option value={0}>Pilihan A</option>
                    <option value={1}>Pilihan B</option>
                    <option value={2}>Pilihan C</option>
                    <option value={3}>Pilihan D</option>
                  </select>
                </div>
              )}
            </div>
          )}

          {form.type === 'truefalse' && (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center gap-3">
              <span className="font-black text-emerald-900">Kunci Jawaban Pernyataan:</span>
              <button
                type="button"
                onClick={() => setForm({ ...form, correctIndex: 0 })}
                className={`px-4 py-2 rounded-xl font-black border-2 cursor-pointer transition ${
                  form.correctIndex === 0
                    ? 'bg-emerald-600 border-emerald-700 text-white'
                    : 'bg-white border-emerald-200 text-emerald-800'
                }`}
              >
                ✅ Pernyataan BENAR
              </button>
              <button
                type="button"
                onClick={() => setForm({ ...form, correctIndex: 1 })}
                className={`px-4 py-2 rounded-xl font-black border-2 cursor-pointer transition ${
                  form.correctIndex === 1
                    ? 'bg-rose-600 border-rose-700 text-white'
                    : 'bg-white border-rose-200 text-rose-800'
                }`}
              >
                ❌ Pernyataan SALAH
              </button>
            </div>
          )}

          {form.type === 'order' && (
            <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-black text-sky-900">
                  🔢 Urutan Benar (dari langkah 1 ke terakhir)
                </span>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, orderItems: [...form.orderItems, ''] })}
                  className="px-2.5 py-1 rounded-lg bg-sky-600 text-white font-bold cursor-pointer"
                >
                  + Tambah Item
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {form.orderItems.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-1.5">
                    <span className="w-6 h-6 rounded-lg bg-sky-200 text-sky-900 font-black flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <input
                      type="text"
                      value={item}
                      onChange={(e) => {
                        const next = [...form.orderItems]
                        next[idx] = e.target.value
                        setForm({ ...form, orderItems: next })
                      }}
                      placeholder={`Urutan ke-${idx + 1}${idx < 2 ? ' *' : ''}`}
                      className="flex-1 border border-sky-200 rounded-xl px-3 py-2 bg-white"
                    />
                    {form.orderItems.length > 2 && (
                      <button
                        type="button"
                        onClick={() =>
                          setForm({
                            ...form,
                            orderItems: form.orderItems.filter((_, i) => i !== idx),
                          })
                        }
                        className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {form.type === 'match' && (
            <div className="p-4 rounded-2xl bg-purple-50 border border-purple-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-black text-purple-900">🧩 Pasangan Kiri ↔ Kanan</span>
                <button
                  type="button"
                  onClick={() =>
                    setForm({
                      ...form,
                      matchPairs: [...form.matchPairs, { left: '', right: '' }],
                    })
                  }
                  className="px-2.5 py-1 rounded-lg bg-purple-600 text-white font-bold cursor-pointer"
                >
                  + Tambah Pasangan
                </button>
              </div>
              <div className="space-y-2">
                {form.matchPairs.map((pair, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={pair.left}
                      onChange={(e) => {
                        const next = [...form.matchPairs]
                        next[idx] = { ...next[idx], left: e.target.value }
                        setForm({ ...form, matchPairs: next })
                      }}
                      placeholder={`Kiri ${idx + 1}${idx < 2 ? ' *' : ''}`}
                      className="flex-1 border border-purple-200 rounded-xl px-3 py-2 bg-white"
                    />
                    <span className="font-black text-purple-600">↔</span>
                    <input
                      type="text"
                      value={pair.right}
                      onChange={(e) => {
                        const next = [...form.matchPairs]
                        next[idx] = { ...next[idx], right: e.target.value }
                        setForm({ ...form, matchPairs: next })
                      }}
                      placeholder={`Kanan ${idx + 1}${idx < 2 ? ' *' : ''}`}
                      className="flex-1 border border-purple-200 rounded-xl px-3 py-2 bg-white"
                    />
                    {form.matchPairs.length > 2 && (
                      <button
                        type="button"
                        onClick={() =>
                          setForm({
                            ...form,
                            matchPairs: form.matchPairs.filter((_, i) => i !== idx),
                          })
                        }
                        className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Modal */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting}
            className={`px-5 py-2.5 rounded-xl text-white font-black text-xs cursor-pointer transition disabled:opacity-50 ${
              isEdit ? 'bg-indigo-600 hover:bg-indigo-700' : 'bg-emerald-600 hover:bg-emerald-700'
            }`}
          >
            {submitting
              ? 'Menyimpan...'
              : isEdit
                ? '💾 Simpan Perubahan'
                : '+ Tambah ke Bank Soal'}
          </button>
        </div>
      </form>
    </div>
  )
}

