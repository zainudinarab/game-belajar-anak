import React, { useEffect, useState } from 'react'
import {
  AlertTriangle,
  Award,
  BarChart3,
  BookOpen,
  CalendarClock,
  RefreshCw,
  Sparkles,
  Star,
} from 'lucide-react'
import { gameApi, type ApiUser, type ChildLearningReport } from '../api/client'
import type { WorldInfo } from '../data/questions'

interface ParentMonitorPanelProps {
  childrenList: ApiUser[]
  worldOptions: WorldInfo[]
  selectedChildId?: number | null
  onSelectChild?: (childId: number) => void
}

const MODE_LABELS: Record<string, string> = {
  level: 'Peta Pulau',
  quick: 'Main Cepat',
  timeattack: 'Kilat 30 Detik',
  memory: 'Memory Flip',
  duel: 'Duel 2 Pemain',
  boss: 'Pertarungan Boss',
  meteor: 'Hujan Meteor',
  scramble: 'Susun Kata',
}

function formatTanggal(iso?: string | null): string {
  if (!iso) return 'Belum ada aktivitas'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return 'Belum ada aktivitas'
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export const ParentMonitorPanel: React.FC<ParentMonitorPanelProps> = ({
  childrenList,
  worldOptions,
  selectedChildId,
  onSelectChild,
}) => {
  const [activeId, setActiveId] = useState<number>(
    selectedChildId || childrenList[0]?.id || 0
  )
  const [report, setReport] = useState<ChildLearningReport | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (selectedChildId && selectedChildId !== activeId) {
      setActiveId(selectedChildId)
    } else if (!activeId && childrenList.length > 0) {
      setActiveId(childrenList[0].id)
    }
  }, [selectedChildId, childrenList, activeId])

  const loadReport = async (childId: number) => {
    if (!childId) return
    setLoading(true)
    setError('')
    try {
      const data = await gameApi.getChildReport(childId)
      setReport(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat rapor belajar anak')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (activeId) {
      loadReport(activeId)
    } else {
      setReport(null)
    }
  }, [activeId])

  if (childrenList.length === 0) {
    return (
      <div className="bg-white rounded-3xl border-2 border-slate-200 p-8 text-center space-y-2">
        <div className="text-4xl">🛡️</div>
        <div className="font-black text-slate-800 text-sm">
          Belum Ada Akun Anak untuk Dipantau
        </div>
        <p className="text-xs text-slate-500">
          Tambahkan akun anak terlebih dahulu di tab <strong>Ksatria / Anak</strong> agar orang tua bisa memantau progres belajar mereka.
        </p>
      </div>
    )
  }

  const worldById = new Map(worldOptions.map((w) => [w.id, w]))
  const summary = report?.summary

  return (
    <div className="space-y-5">
      {/* Pemilih Anak */}
      <div className="bg-white rounded-3xl border-2 border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {childrenList.map((ch) => {
            const isSelected = ch.id === activeId
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => {
                  setActiveId(ch.id)
                  onSelectChild?.(ch.id)
                }}
                className={`px-3.5 py-2 rounded-2xl border-2 text-xs font-black flex items-center gap-2 cursor-pointer transition ${
                  isSelected
                    ? 'bg-slate-900 border-slate-900 text-white shadow-xs'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span className="text-base">{ch.active_avatar || '🦊'}</span>
                <span>{ch.nama_lengkap}</span>
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full ${
                    isSelected ? 'bg-white/20 text-white' : 'bg-white text-slate-500'
                  }`}
                >
                  {ch.target_mode === 'FORMAL'
                    ? `${ch.jenjang} ${ch.kelas || ''}`.trim()
                    : 'BEBAS'}
                </span>
              </button>
            )
          })}
        </div>

        <button
          type="button"
          onClick={() => activeId && loadReport(activeId)}
          disabled={loading}
          className="px-3.5 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-800 text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          <span>Muat Ulang Rapor</span>
        </button>
      </div>

      {error && (
        <div className="bg-rose-50 border-2 border-rose-200 text-rose-700 rounded-2xl p-4 text-xs font-bold">
          {error}
        </div>
      )}

      {loading && !report ? (
        <div className="bg-white rounded-3xl border-2 border-slate-200 p-8 text-center text-xs text-slate-500">
          Menghitung rapor perkembangan belajar...
        </div>
      ) : report && summary ? (
        <>
          {/* Identitas & Ringkasan Anak */}
          <div className="bg-gradient-to-r from-sky-50 via-white to-indigo-50 rounded-3xl border-2 border-sky-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-14 h-14 rounded-2xl bg-white border-2 border-sky-200 flex items-center justify-center text-3xl shadow-xs">
                {report.child.active_avatar || '🦊'}
              </div>
              <div>
                <h2 className="text-lg font-black text-slate-800">
                  {report.child.nama_lengkap}
                </h2>
                <div className="text-xs text-slate-600 flex flex-wrap items-center gap-2 mt-0.5">
                  <span className="font-bold">@{report.child.username}</span>
                  <span>&bull;</span>
                  <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 font-bold text-[11px]">
                    {report.child.target_mode === 'FORMAL'
                      ? `Formal • ${report.child.jenjang} • ${report.child.kelas}`
                      : 'Mode Bebas (Umum)'}
                  </span>
                  {report.child.mata_pelajaran_fokus && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold text-[11px]">
                      Fokus: {report.child.mata_pelajaran_fokus}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <div className="text-xs text-slate-500 flex items-center gap-1.5 bg-white px-3.5 py-2 rounded-2xl border border-slate-200 self-start sm:self-auto">
              <CalendarClock size={14} className="text-sky-600" />
              <span>
                Aktivitas terakhir: <strong>{formatTanggal(summary.last_played_at)}</strong>
              </span>
            </div>
          </div>

          {/* 4 Kartu Metrik Utama */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-white rounded-3xl border-2 border-slate-200 p-4 space-y-1">
              <div className="text-[11px] font-bold text-slate-500 flex items-center gap-1.5">
                <BarChart3 size={14} className="text-emerald-600" />
                <span>Akurasi Jawaban</span>
              </div>
              <div className="text-2xl font-black text-slate-900">
                {summary.overall_accuracy}%
              </div>
              <div className="text-[11px] text-slate-500">
                {summary.total_correct}/{summary.total_questions} soal benar &bull;{' '}
                {summary.total_sessions} sesi
              </div>
            </div>

            <div className="bg-white rounded-3xl border-2 border-slate-200 p-4 space-y-1">
              <div className="text-[11px] font-bold text-slate-500 flex items-center gap-1.5">
                <Star size={14} className="text-amber-500" />
                <span>Bintang Pulau</span>
              </div>
              <div className="text-2xl font-black text-slate-900">
                {summary.three_star_islands}{' '}
                <span className="text-sm font-extrabold text-amber-600">⭐⭐⭐</span>
              </div>
              <div className="text-[11px] text-slate-500">
                {summary.two_star_islands} pulau 2⭐ &bull; {summary.total_islands_cleared} pulau selesai
              </div>
            </div>

            <div className="bg-white rounded-3xl border-2 border-slate-200 p-4 space-y-1">
              <div className="text-[11px] font-bold text-slate-500 flex items-center gap-1.5">
                <Sparkles size={14} className="text-sky-500" />
                <span>Bintang &amp; Berlian</span>
              </div>
              <div className="text-xl font-black text-slate-900">
                ⭐ {report.child.stars} &bull; 💎 {report.child.diamonds}
              </div>
              <div className="text-[11px] text-emerald-700 font-bold">
                Nilai hadiah: Rp{' '}
                {(
                  report.child.diamonds * (report.child.diamond_rate_rp || 500)
                ).toLocaleString('id-ID')}
              </div>
            </div>

            <div className="bg-white rounded-3xl border-2 border-slate-200 p-4 space-y-1">
              <div className="text-[11px] font-bold text-slate-500 flex items-center gap-1.5">
                <Award size={14} className="text-purple-600" />
                <span>Rekor Streak &amp; Pet</span>
              </div>
              <div className="text-xl font-black text-slate-900">
                🔥 {report.child.best_streak}x Benar Beruntun
              </div>
              <div className="text-[11px] text-slate-500">
                Pengalaman Pet: {report.child.pet_xp} XP
              </div>
            </div>
          </div>

          {/* Rekomendasi / Mata Pelajaran Perlu Latihan */}
          {report.subject_stats.length > 0 && (
            <div
              className={`rounded-3xl border-2 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                report.weak_subjects.length > 0
                  ? 'bg-amber-50 border-amber-200 text-amber-900'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-900'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle
                  size={18}
                  className={
                    report.weak_subjects.length > 0
                      ? 'text-amber-600 shrink-0 mt-0.5'
                      : 'text-emerald-600 shrink-0 mt-0.5'
                  }
                />
                <div className="text-xs">
                  {report.weak_subjects.length > 0 ? (
                    <>
                      <div className="font-black">Perlu Pendampingan / Latihan Tambahan:</div>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {report.weak_subjects.map((ws) => (
                          <span
                            key={ws.mata_pelajaran}
                            className="px-2.5 py-1 rounded-full bg-white border border-amber-300 font-bold text-[11px]"
                          >
                            {ws.mata_pelajaran}: {ws.accuracy}% ({ws.correct_count}/
                            {ws.total_questions})
                          </span>
                        ))}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="font-black">Perkembangan Belajar Sangat Baik!</div>
                      <div className="text-[11px] opacity-85">
                        Semua mata pelajaran yang dimainkan memiliki akurasi di atas 75%.
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Grid: Akurasi per Mapel + Progres per Dunia */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Per Mata Pelajaran */}
            <div className="bg-white rounded-3xl border-2 border-slate-200 p-5 space-y-4">
              <h3 className="font-black text-sm text-slate-800 flex items-center gap-2">
                <BookOpen size={16} className="text-sky-600" />
                <span>Penguasaan per Mata Pelajaran</span>
              </h3>
              {report.subject_stats.length === 0 ? (
                <div className="text-xs text-slate-400 italic py-6 text-center">
                  Belum ada catatan ronde kuis. Minta anak menyelesaikan 1 pulau atau ronde bermain!
                </div>
              ) : (
                <div className="space-y-3">
                  {report.subject_stats.map((st) => {
                    const barColor =
                      st.accuracy >= 80
                        ? 'bg-emerald-500'
                        : st.accuracy >= 60
                          ? 'bg-amber-400'
                          : 'bg-rose-500'
                    return (
                      <div key={st.mata_pelajaran} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-black text-slate-800">{st.mata_pelajaran}</span>
                          <span className="font-bold text-slate-600">
                            {st.total_questions > 0
                              ? `${st.accuracy}% (${st.correct_count}/${st.total_questions})`
                              : `${st.sessions} sesi`}
                            {' • '}⭐ {st.stars_earned}
                          </span>
                        </div>
                        <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${barColor}`}
                            style={{
                              width: `${st.total_questions > 0 ? Math.max(6, st.accuracy) : 100}%`,
                            }}
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Progres per Dunia */}
            <div className="bg-white rounded-3xl border-2 border-slate-200 p-5 space-y-4">
              <h3 className="font-black text-sm text-slate-800 flex items-center gap-2">
                <Star size={16} className="text-amber-500" />
                <span>Bintang Pulau per Dunia</span>
              </h3>
              {report.world_stars.length === 0 ? (
                <div className="text-xs text-slate-400 italic py-6 text-center">
                  Anak belum menyelesaikan pulau di peta petualangan.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {report.world_stars.map((ws) => {
                    const info = worldById.get(ws.world_id)
                    return (
                      <div
                        key={ws.world_id}
                        className="p-3 rounded-2xl border border-slate-100 bg-slate-50 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="text-xl shrink-0">{info?.emoji || '🗺️'}</span>
                          <div className="truncate">
                            <div className="font-black text-slate-800 truncate">
                              {info?.title || ws.world_id}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {ws.islands_cleared} pulau selesai
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 font-bold text-[11px]">
                          <span className="px-2 py-1 rounded-xl bg-amber-100 text-amber-800">
                            {ws.three_stars}× 3⭐
                          </span>
                          <span className="px-2 py-1 rounded-xl bg-sky-100 text-sky-800">
                            {ws.two_stars}× 2⭐
                          </span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Riwayat Sesi Terbaru */}
          <div className="bg-white rounded-3xl border-2 border-slate-200 p-5 space-y-4">
            <h3 className="font-black text-sm text-slate-800">
              Riwayat Aktivitas Belajar Terbaru ({report.recent_logs.length})
            </h3>
            {report.recent_logs.length === 0 ? (
              <div className="text-xs text-slate-400 italic py-6 text-center">
                Belum ada riwayat sesi bermain yang tercatat.
              </div>
            ) : (
              <div className="space-y-2">
                {report.recent_logs.map((log) => {
                  const world = worldById.get(log.world_id)
                  const pct =
                    log.total_questions > 0
                      ? Math.round((log.correct_count / log.total_questions) * 100)
                      : null
                  return (
                    <div
                      key={log.id}
                      className="p-3 rounded-2xl border border-slate-100 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5 font-black text-slate-800">
                          <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[10px]">
                            {MODE_LABELS[log.mode] || log.mode}
                          </span>
                          <span>{log.mata_pelajaran || 'Umum'}</span>
                          {log.mode === 'level' && (
                            <span className="text-slate-500 font-bold">
                              &bull; {world?.title || log.world_id} (Pulau {log.level})
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {formatTanggal(log.created_at)}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0 text-[11px] font-black">
                        {pct !== null && (
                          <span
                            className={`px-2.5 py-1 rounded-xl ${
                              pct >= 80
                                ? 'bg-emerald-100 text-emerald-800'
                                : pct >= 60
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {log.correct_count}/{log.total_questions} ({pct}%)
                          </span>
                        )}
                        {log.island_stars > 0 && (
                          <span className="px-2 py-1 rounded-xl bg-amber-100 text-amber-800">
                            {'⭐'.repeat(log.island_stars)}
                          </span>
                        )}
                        <span className="px-2 py-1 rounded-xl bg-white border border-slate-200 text-slate-700">
                          +{log.stars_earned} ⭐ &bull; +{log.diamonds_earned} 💎
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
  )
}

