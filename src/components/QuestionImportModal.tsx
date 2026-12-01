import React, { useMemo, useRef, useState } from 'react'
import { CheckCircle2, Download, FileJson, Sparkles, Upload, X, AlertCircle } from 'lucide-react'
import { gameApi, getToken, mapApiQuestion } from '../api/client'
import type { JenjangSekolah, MatchPair, ModeTema, Question, QuestionType, WorldId } from '../data/questions'

const SAMPLE_IMPORT_JSON = [
  {
    mode_tema: 'FORMAL',
    jenjang: 'SD',
    kelas: 'Kelas 3',
    mata_pelajaran: 'Matematika',
    world_id: 'berhitung',
    level: 1,
    type: 'choice',
    emoji: '✖️',
    prompt: '[SD Kelas 3] Berapakah hasil dari 6 × 7?',
    options: ['36', '42', '48', '54'],
    correct_index: 1,
    explanation: '6 × 7 = 42!',
  },
  {
    mode_tema: 'FORMAL',
    jenjang: 'SD',
    kelas: 'Kelas 3',
    mata_pelajaran: 'IPA',
    world_id: 'alam',
    level: 1,
    type: 'balloon',
    emoji: '☀️',
    prompt: 'Ketuk balon sumber energi terbesar bagi bumi!',
    options: ['Bulan', 'Matahari', 'Lampu', 'Baterai'],
    correct_index: 1,
    explanation: 'Matahari adalah sumber energi panas dan cahaya terbesar bagi bumi!',
  },
  {
    mode_tema: 'BEBAS',
    jenjang: 'UMUM',
    kelas: 'SEMUA',
    mata_pelajaran: 'Alam',
    world_id: 'alam',
    level: 2,
    type: 'multi',
    emoji: '🐾',
    prompt: 'Pilih semua hewan yang berkembang biak dengan bertelur!',
    options: ['Ayam', 'Kucing', 'Bebek', 'Sapi'],
    correct_indices: [0, 2],
    explanation: 'Ayam dan Bebek adalah unggas yang bertelur!',
  },
  {
    mode_tema: 'BEBAS',
    jenjang: 'UMUM',
    kelas: 'SEMUA',
    mata_pelajaran: 'PAI / Agama',
    world_id: 'akhlak',
    level: 1,
    type: 'truefalse',
    emoji: '🕌',
    prompt: 'Benar atau Salah: Sebelum makan sebaiknya kita membaca Bismillah.',
    correct_index: 0,
    explanation: 'Betul! Membaca Bismillah membuat makanan kita berkah.',
  },
  {
    mode_tema: 'BEBAS',
    jenjang: 'UMUM',
    kelas: 'SEMUA',
    mata_pelajaran: 'Hijaiyah',
    world_id: 'hijaiyah',
    level: 1,
    type: 'order',
    emoji: '📖',
    prompt: 'Urutkan 3 huruf hijaiyah pertama secara berurutan!',
    order_items: ['ا (Alif)', 'ب (Ba)', 'ت (Ta)'],
    explanation: 'Urutan yang benar adalah Alif, Ba, Ta!',
  },
  {
    mode_tema: 'BEBAS',
    jenjang: 'UMUM',
    kelas: 'SEMUA',
    mata_pelajaran: 'Berhitung',
    world_id: 'berhitung',
    level: 2,
    type: 'match',
    emoji: '🧩',
    prompt: 'Pasangkan penjumlahan di kiri dengan hasilnya!',
    match_pairs: [
      { left: '5 + 5', right: '10' },
      { left: '7 + 3', right: '10' },
      { left: '8 + 4', right: '12' },
    ],
    explanation: 'Hebat! Semua pasangan benar!',
  },
]

export interface ParsedImportItem {
  id?: string
  mode_tema: ModeTema
  jenjang: JenjangSekolah
  kelas: string
  mata_pelajaran: string
  world_id: WorldId
  level: number
  type: QuestionType
  emoji: string
  prompt: string
  options: string[]
  correct_index: number
  correct_indices: number[]
  order_items: string[]
  match_pairs: MatchPair[]
  explanation: string
}

function downloadJsonFile(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

/** Export existing questions into clean human-readable JSON for editing & re-import. */
export function exportQuestionsToJson(questions: Question[]) {
  const clean = questions.map((q) => ({
    id: q.id,
    mode_tema: q.modeTema || 'BEBAS',
    jenjang: q.jenjang || 'UMUM',
    kelas: q.kelas || 'SEMUA',
    mata_pelajaran: q.mataPelajaran || 'Umum',
    world_id: q.worldId,
    level: q.level,
    type: q.type || 'choice',
    emoji: q.emoji,
    prompt: q.prompt,
    ...(q.options && q.options.length > 0 ? { options: q.options } : {}),
    ...(q.type !== 'order' && q.type !== 'match' && q.type !== 'multi'
      ? { correct_index: q.correctIndex }
      : {}),
    ...(q.correctIndices && q.correctIndices.length > 0
      ? { correct_indices: q.correctIndices }
      : {}),
    ...(q.orderItems && q.orderItems.length > 0 ? { order_items: q.orderItems } : {}),
    ...(q.matchPairs && q.matchPairs.length > 0 ? { match_pairs: q.matchPairs } : {}),
    explanation: q.explanation,
  }))
  downloadJsonFile(`bank-soal-${new Date().toISOString().slice(0, 10)}.json`, clean)
}

function parseArrayField<T>(direct: unknown, jsonStr: unknown): T[] {
  if (Array.isArray(direct)) return direct as T[]
  if (typeof jsonStr === 'string' && jsonStr.trim()) {
    try {
      const parsed = JSON.parse(jsonStr)
      if (Array.isArray(parsed)) return parsed as T[]
    } catch {
      return []
    }
  }
  return []
}

function stripMarkdownCodeFence(text: string): string {
  const trimmed = text.trim()
  const match = trimmed.match(/^```(?:json)?\s*\r?\n([\s\S]*?)\r?\n```$/i)
  if (match) return match[1].trim()
  return trimmed
}

function parseImportText(rawText: string): {
  items: ParsedImportItem[]
  errors: string[]
} {
  const trimmed = stripMarkdownCodeFence(rawText)
  if (!trimmed) return { items: [], errors: [] }

  let rawData: unknown
  try {
    rawData = JSON.parse(trimmed)
  } catch (err: any) {
    return { items: [], errors: [`JSON tidak valid: ${err?.message || 'periksa tanda koma atau kutip'}`] }
  }

  const arr = Array.isArray(rawData)
    ? rawData
    : rawData && typeof rawData === 'object' && Array.isArray((rawData as any).questions)
      ? (rawData as any).questions
      : null

  if (!arr) {
    return {
      items: [],
      errors: ['Format harus berupa array JSON [...] atau objek {"questions": [...]}'],
    }
  }

  const items: ParsedImportItem[] = []
  const errors: string[] = []

  arr.forEach((raw: any, idx: number) => {
    const rowNum = idx + 1
    if (!raw || typeof raw !== 'object') {
      errors.push(`Baris #${rowNum}: bukan objek soal`)
      return
    }
    const prompt = String(raw.prompt || '').trim()
    if (!prompt) {
      errors.push(`Soal #${rowNum}: field "prompt" wajib diisi`)
      return
    }

    const qType = (raw.type || 'choice') as QuestionType
    const options = parseArrayField<string>(raw.options, raw.options_json).map((s) =>
      String(s).trim()
    ).filter(Boolean)
    const correctIndices = parseArrayField<number>(
      raw.correct_indices ?? raw.correctIndices,
      raw.correct_indices_json
    ).map(Number)
    const orderItems = parseArrayField<string>(
      raw.order_items ?? raw.orderItems,
      raw.order_items_json
    ).map((s) => String(s).trim()).filter(Boolean)
    const matchPairs = parseArrayField<MatchPair>(
      raw.match_pairs ?? raw.matchPairs,
      raw.match_pairs_json
    ).filter((p) => p && String(p.left || '').trim() && String(p.right || '').trim())

    if ((qType === 'choice' || qType === 'balloon' || qType === 'multi') && options.length < 2) {
      errors.push(`Soal #${rowNum} (${qType}): minimal isi 2 item di "options"`)
      return
    }
    if (qType === 'order' && orderItems.length < 2) {
      errors.push(`Soal #${rowNum} (order): minimal isi 2 item di "order_items"`)
      return
    }
    if (qType === 'match' && matchPairs.length < 2) {
      errors.push(`Soal #${rowNum} (match): minimal isi 2 pasangan di "match_pairs"`)
      return
    }

    const modeTema = String(raw.mode_tema || raw.modeTema || 'BEBAS').toUpperCase() as ModeTema
    const kelasVal = String(raw.kelas || '').trim()
    if (modeTema === 'FORMAL' && (!kelasVal || kelasVal.toUpperCase() === 'SEMUA')) {
      errors.push(
        `Soal #${rowNum} (Mode FORMAL): field "kelas" wajib diisi kelas spesifik (bukan kosong atau SEMUA)`
      )
      return
    }

    items.push({
      id: raw.id ? String(raw.id).trim() : undefined,
      mode_tema: modeTema,
      jenjang: (raw.jenjang || 'UMUM') as JenjangSekolah,
      kelas: kelasVal || 'SEMUA',
      mata_pelajaran: String(raw.mata_pelajaran || raw.mataPelajaran || 'Umum'),
      world_id: (raw.world_id || raw.worldId || 'berhitung') as WorldId,
      level: Number(raw.level) > 0 ? Number(raw.level) : 1,
      type: qType,
      emoji: String(raw.emoji || '🎯'),
      prompt,
      options: qType === 'truefalse' && options.length < 2 ? ['Benar', 'Salah'] : options,
      correct_index: Number(raw.correct_index ?? raw.correctIndex ?? 0),
      correct_indices: correctIndices,
      order_items: orderItems,
      match_pairs: matchPairs,
      explanation: String(raw.explanation || 'Jawaban benar! Hebat!'),
    })
  })

  return { items, errors }
}

interface QuestionImportModalProps {
  open: boolean
  questions: Question[]
  onClose: () => void
  onImported: (nextQuestions: Question[]) => void
}

export const QuestionImportModal: React.FC<QuestionImportModalProps> = ({
  open,
  questions,
  onClose,
  onImported,
}) => {
  const [jsonText, setJsonText] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [serverError, setServerError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const parsed = useMemo(() => parseImportText(jsonText), [jsonText])

  if (!open) return null

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setServerError('')
    setSuccessMsg('')
    try {
      const content = await file.text()
      setJsonText(content)
    } catch {
      setServerError('Gagal membaca file JSON')
    } finally {
      e.target.value = ''
    }
  }

  const handleFillSample = () => {
    setServerError('')
    setSuccessMsg('')
    setJsonText(JSON.stringify(SAMPLE_IMPORT_JSON, null, 2))
  }

  const handleImportSubmit = async () => {
    if (parsed.items.length === 0 || parsed.errors.length > 0) return
    setSubmitting(true)
    setServerError('')
    setSuccessMsg('')

    try {
      if (getToken()) {
        const res = await gameApi.importQuestions(parsed.items)
        const importedMapped = (res.questions || []).map(mapApiQuestion)
        const importedMap = new Map(importedMapped.map((q) => [q.id, q]))
        const merged = [
          ...questions.map((q) => importedMap.get(q.id) || q),
          ...importedMapped.filter((q) => !questions.some((old) => old.id === q.id)),
        ]
        onImported(merged)
        setSuccessMsg(
          `Berhasil mengimpor ${res.imported} soal (${res.created} baru, ${res.updated} diperbarui)!`
        )
      } else {
        const now = Date.now()
        const localCreated: Question[] = parsed.items.map((item, i) => ({
          id: item.id || `imp-local-${now}-${i}`,
          modeTema: item.mode_tema,
          jenjang: item.jenjang,
          kelas: item.kelas,
          mataPelajaran: item.mata_pelajaran,
          worldId: item.world_id,
          level: item.level,
          type: item.type,
          emoji: item.emoji,
          prompt: item.prompt,
          options: item.options,
          correctIndex: item.correct_index,
          correctIndices: item.correct_indices.length > 0 ? item.correct_indices : undefined,
          orderItems: item.order_items.length > 0 ? item.order_items : undefined,
          matchPairs: item.match_pairs.length > 0 ? item.match_pairs : undefined,
          explanation: item.explanation,
        }))
        onImported([...questions, ...localCreated])
        setSuccessMsg(`Berhasil mengimpor ${localCreated.length} soal ke penyimpanan lokal!`)
      }
      setJsonText('')
    } catch (err: any) {
      setServerError(err?.message || 'Gagal mengimpor soal ke server')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl border-2 border-indigo-200 animate-pop overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-indigo-600 to-purple-600 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <FileJson size={22} className="text-amber-300" />
            <div>
              <h3 className="font-black text-base">Impor Soal Massal via JSON</h3>
              <p className="text-[11px] text-indigo-100">
                Upload file .json atau tempel langsung teks JSON (mendukung semua 6 tipe soal).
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
          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFilePick}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-black flex items-center gap-1.5 cursor-pointer"
            >
              <Upload size={14} />
              <span>Pilih File .JSON</span>
            </button>
            <button
              type="button"
              onClick={handleFillSample}
              className="px-3.5 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 font-black flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles size={14} />
              <span>Isi Contoh 6 Tipe Soal</span>
            </button>
            <button
              type="button"
              onClick={() => downloadJsonFile('template-impor-soal.json', SAMPLE_IMPORT_JSON)}
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Download size={14} />
              <span>Unduh Template</span>
            </button>
            {jsonText && (
              <button
                type="button"
                onClick={() => {
                  setJsonText('')
                  setServerError('')
                  setSuccessMsg('')
                }}
                className="px-3 py-2 rounded-xl text-rose-600 hover:bg-rose-50 font-bold cursor-pointer ml-auto"
              >
                Bersihkan
              </button>
            )}
          </div>

          {/* Textarea JSON */}
          <div>
            <label className="font-black text-slate-700 block mb-1.5">
              Tempel JSON Soal di Sini:
            </label>
            <textarea
              rows={9}
              value={jsonText}
              onChange={(e) => {
                setJsonText(e.target.value)
                setServerError('')
                setSuccessMsg('')
              }}
              placeholder={`[\n  {\n    "mode_tema": "FORMAL",\n    "jenjang": "SD",\n    "kelas": "Kelas 3",\n    "mata_pelajaran": "Matematika",\n    "world_id": "berhitung",\n    "level": 1,\n    "type": "choice",\n    "emoji": "✖️",\n    "prompt": "Berapa 6 × 7?",\n    "options": ["36", "42", "48", "54"],\n    "correct_index": 1,\n    "explanation": "6 × 7 = 42!"\n  }\n]`}
              className="w-full font-mono text-[11px] border-2 border-slate-200 focus:border-indigo-400 outline-none rounded-2xl p-3 bg-slate-50"
            />
          </div>

          {/* Feedback / Errors / Success */}
          {serverError && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 font-bold flex items-center gap-2">
              <AlertCircle size={16} className="shrink-0" />
              <span>{serverError}</span>
            </div>
          )}
          {successMsg && (
            <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold flex items-center gap-2">
              <CheckCircle2 size={16} className="shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}
          {parsed.errors.length > 0 && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 space-y-1">
              <div className="font-black flex items-center gap-1.5">
                <AlertCircle size={15} />
                <span>Periksa Format JSON ({parsed.errors.length} masalah):</span>
              </div>
              <ul className="list-disc pl-5 space-y-0.5 text-[11px]">
                {parsed.errors.slice(0, 5).map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Live Preview */}
          {parsed.items.length > 0 && (
            <div className="rounded-2xl bg-indigo-50/70 border border-indigo-200 p-3.5 space-y-2">
              <div className="font-black text-indigo-900 flex items-center justify-between">
                <span>✅ Siap Diimpor: {parsed.items.length} Soal</span>
                <span className="text-[10px] font-bold text-indigo-700">
                  Preview {Math.min(5, parsed.items.length)} teratas
                </span>
              </div>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {parsed.items.slice(0, 5).map((item, idx) => (
                  <div
                    key={idx}
                    className="p-2 rounded-xl bg-white border border-indigo-100 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 truncate font-bold text-slate-800">
                      {item.emoji} {item.prompt}
                    </div>
                    <span className="px-2 py-0.5 rounded-lg bg-indigo-100 text-indigo-800 text-[10px] font-black shrink-0">
                      {item.type} • {item.jenjang}
                      {item.kelas && item.kelas !== 'SEMUA' ? ` ${item.kelas}` : ''} •{' '}
                      {item.mata_pelajaran}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
          >
            Tutup
          </button>
          <button
            type="button"
            disabled={submitting || parsed.items.length === 0 || parsed.errors.length > 0}
            onClick={handleImportSubmit}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-black text-xs cursor-pointer transition"
          >
            {submitting
              ? 'Mengimpor...'
              : `🚀 Impor ${parsed.items.length || ''} Soal Sekarang`}
          </button>
        </div>
      </div>
    </div>
  )
}

