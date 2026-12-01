import React, { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Lock, Sparkles, Star } from 'lucide-react'
import type { Question, WorldInfo } from '../data/questions'

interface TreasureMapProps {
  world: WorldInfo
  questions: Question[]
  completedLevels: string[]
  levelStars?: Record<string, number>
  claimedChests: string[]
  petEmoji: string
  activeMapelLabel?: string
  onBack: () => void
  onSelectLevel: (level: number) => void
  onClaimChest: () => void
}

const ISLAND_DECOR = ['🏝️', '🌋', '🏰', '⛺', '🏔️']
const LEVELS_PER_CHAPTER = 10

export const TreasureMap: React.FC<TreasureMapProps> = ({
  world,
  questions,
  completedLevels,
  levelStars = {},
  claimedChests,
  petEmoji,
  activeMapelLabel,
  onBack,
  onSelectLevel,
  onClaimChest,
}) => {
  const levels = useMemo(
    () => Array.from(new Set(questions.map((q) => q.level))).sort((a, b) => a - b),
    [questions]
  )
  const totalChapters = Math.max(1, Math.ceil(levels.length / LEVELS_PER_CHAPTER))

  // Fokus otomatis ke bab yang berisi pulau aktif pertama yang belum selesai
  const activeGlobalIdx = useMemo(() => {
    const idx = levels.findIndex((lvl) => !completedLevels.includes(`${world.id}-${lvl}`))
    return idx >= 0 ? idx : Math.max(0, levels.length - 1)
  }, [levels, completedLevels, world.id])

  const [chapter, setChapter] = useState(() =>
    Math.floor(activeGlobalIdx / LEVELS_PER_CHAPTER)
  )

  useEffect(() => {
    const nextChapter = Math.floor(activeGlobalIdx / LEVELS_PER_CHAPTER)
    setChapter(Math.min(nextChapter, totalChapters - 1))
  }, [activeGlobalIdx, totalChapters, world.id])

  const chapterLevels = levels.slice(
    chapter * LEVELS_PER_CHAPTER,
    (chapter + 1) * LEVELS_PER_CHAPTER
  )

  const allDone =
    levels.length > 0 && levels.every((lvl) => completedLevels.includes(`${world.id}-${lvl}`))
  const chestClaimed = claimedChests.includes(world.id)

  const getStarsForLevel = (lvl: number) => {
    const key = `${world.id}-${lvl}`
    if (typeof levelStars[key] === 'number') return levelStars[key]
    return completedLevels.includes(key) ? 3 : 0
  }

  const totalWorldStars = levels.reduce((sum, lvl) => sum + getStarsForLevel(lvl), 0)
  const maxWorldStars = levels.length * 3

  return (
    <div className="max-w-3xl mx-auto space-y-5 animate-pop">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 rounded-2xl bg-white border-2 border-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1.5 hover:bg-slate-50 cursor-pointer"
        >
          <ArrowLeft size={16} />
          <span>Semua Dunia</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <div className="px-3.5 py-1.5 rounded-2xl bg-amber-100 border border-amber-300 text-amber-900 font-black text-xs flex items-center gap-1">
            <Star size={14} className="fill-amber-400 text-amber-500" />
            <span>
              {totalWorldStars} / {maxWorldStars} Bintang Pulau
            </span>
          </div>
          <div className={`px-4 py-1.5 rounded-2xl font-black text-xs ${world.badgeBg}`}>
            {world.emoji} {world.title}
            {activeMapelLabel && activeMapelLabel !== 'ALL' ? ` • ${activeMapelLabel}` : ''}
            {' '}({levels.length} Level)
          </div>
        </div>
      </div>

      {/* Kanvas Peta Harta Karun */}
      <div className="relative rounded-3xl border-4 border-amber-300 bg-gradient-to-b from-sky-200 via-amber-50 to-emerald-100 p-6 sm:p-10 shadow-xl overflow-hidden">
        {/* Dekorasi Peta (Kompas, Kapal, Pohon, Awan) */}
        <div className="pointer-events-none select-none">
          <span className="absolute top-4 left-5 text-3xl opacity-75">🧭</span>
          <span className="absolute top-6 right-6 text-3xl opacity-75">☁️</span>
          <span className="absolute top-1/3 left-4 text-2xl opacity-70">⛵</span>
          <span className="absolute top-1/2 right-5 text-3xl opacity-70">🌴</span>
          <span className="absolute bottom-8 left-6 text-3xl opacity-70">🦜</span>
          <span className="absolute bottom-6 right-6 text-3xl opacity-70">🌴</span>
        </div>

        {/* Judul Peta */}
        <div className="relative z-10 text-center space-y-1.5 mb-6">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-200/80 text-amber-900 text-[11px] font-black uppercase tracking-wider">
            <Sparkles size={13} />
            <span>Ikuti Jalur Menuju Harta Karun</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-800">
            {world.title} {world.emoji}
          </h2>
          <p className="text-xs text-slate-600 font-semibold">
            Selesaikan setiap pulau berurutan untuk membuka Peti Harta Karun (+50 ⭐)!
          </p>
        </div>

        {/* Pemilih Bab (jika level > 10) */}
        {totalChapters > 1 && (
          <div className="relative z-10 flex flex-wrap items-center justify-center gap-2 mb-6">
            {Array.from({ length: totalChapters }, (_, cIdx) => {
              const slice = levels.slice(
                cIdx * LEVELS_PER_CHAPTER,
                (cIdx + 1) * LEVELS_PER_CHAPTER
              )
              const startLvl = slice[0]
              const endLvl = slice[slice.length - 1]
              const chapDone =
                slice.length > 0 &&
                slice.every((lvl) => completedLevels.includes(`${world.id}-${lvl}`))
              return (
                <button
                  key={cIdx}
                  type="button"
                  onClick={() => setChapter(cIdx)}
                  className={`px-3.5 py-2 rounded-2xl border-2 text-xs font-black transition cursor-pointer ${
                    chapter === cIdx
                      ? 'bg-amber-400 border-white text-slate-900 shadow-md ring-2 ring-amber-300'
                      : chapDone
                        ? 'bg-emerald-100 border-emerald-300 text-emerald-900 hover:bg-emerald-200'
                        : 'bg-white/90 border-amber-200 text-slate-700 hover:bg-white'
                  }`}
                >
                  {chapDone ? '✅ ' : ''}Bab {cIdx + 1} (Pulau {startLvl}–{endLvl})
                </button>
              )
            })}
          </div>
        )}

        {/* Jalur Pulau Zig-Zag */}
        {levels.length === 0 ? (
          <div className="relative z-10 bg-white/90 rounded-3xl border-2 border-dashed border-amber-300 p-8 text-center text-sm font-bold text-slate-500">
            Belum ada tantangan di dunia ini untuk kelas/pelajaran yang aktif.
          </div>
        ) : (
          <div className="relative z-10 flex flex-col items-center gap-6">
            {chapterLevels.map((lvl, localIdx) => {
              const globalIdx = chapter * LEVELS_PER_CHAPTER + localIdx
              const done = completedLevels.includes(`${world.id}-${lvl}`)
              const islandStars = getStarsForLevel(lvl)
              const unlocked =
                globalIdx === 0 ||
                completedLevels.includes(`${world.id}-${levels[globalIdx - 1]}`)
              const isCurrent = unlocked && !done
              const qCount = questions.filter((q) => q.level === lvl).length
              const offsetClass =
                localIdx % 2 === 0
                  ? '-translate-x-4 sm:-translate-x-14'
                  : 'translate-x-4 sm:translate-x-14'

              return (
                <div key={lvl} className="flex flex-col items-center">
                  <button
                    type="button"
                    disabled={!unlocked}
                    onClick={() => unlocked && onSelectLevel(lvl)}
                    className={`relative group transition-all ${offsetClass} ${
                      unlocked ? 'cursor-pointer active:scale-95' : 'cursor-not-allowed opacity-70'
                    }`}
                  >
                    {/* Karakter Pet berdiri di pulau aktif */}
                    {isCurrent && (
                      <div className="absolute -top-8 left-1/2 -translate-x-1/2 text-3xl animate-bounce drop-shadow-sm">
                        {petEmoji}
                      </div>
                    )}

                    <div
                      className={`w-64 sm:w-72 p-4 rounded-3xl border-4 flex items-center gap-3.5 shadow-md transition ${
                        done
                          ? 'bg-emerald-500 border-emerald-200 text-white'
                          : isCurrent
                            ? 'bg-amber-400 border-white text-slate-900 ring-4 ring-amber-300/80'
                            : 'bg-slate-200 border-slate-300 text-slate-500'
                      }`}
                    >
                      <div
                        className={`w-12 h-12 rounded-2xl flex items-center justify-center text-2xl shrink-0 ${
                          done
                            ? 'bg-white/25'
                            : isCurrent
                              ? 'bg-white text-slate-900'
                              : 'bg-slate-300/70'
                        }`}
                      >
                        {!unlocked ? <Lock size={22} /> : ISLAND_DECOR[globalIdx % ISLAND_DECOR.length]}
                      </div>
                      <div className="text-left flex-1 min-w-0">
                        <div className="font-black text-base leading-tight">
                          Pulau {lvl} {globalIdx === levels.length - 1 ? '(Boss)' : ''}
                        </div>
                        <div className="text-[11px] font-bold opacity-90 mt-0.5 truncate">
                          {done
                            ? islandStars >= 3
                              ? 'Sempurna • 3/3 ⭐'
                              : `Benar Sebagian (${islandStars}/3 ⭐) • Ulang?`
                            : unlocked
                              ? `${qCount} Tantangan • Klik Main!`
                              : 'Terkunci'}
                        </div>
                        {/* 3 Slot Bintang Setiap Pulau */}
                        <div className="flex items-center gap-1 mt-1.5">
                          {[1, 2, 3].map((slot) => {
                            const lit = slot <= islandStars
                            return (
                              <Star
                                key={slot}
                                size={16}
                                className={
                                  lit
                                    ? 'fill-amber-300 text-amber-400 drop-shadow-2xs'
                                    : done
                                      ? 'fill-emerald-700/40 text-emerald-100/60'
                                      : isCurrent
                                        ? 'fill-amber-200/70 text-amber-700/40'
                                        : 'fill-slate-300/60 text-slate-400/60'
                                }
                              />
                            )
                          })}
                        </div>
                      </div>
                    </div>
                  </button>

                  {/* Garis Penghubung Putus-Putus */}
                  <div className="h-8 border-l-4 border-dashed border-amber-500/70 my-1" />
                </div>
              )
            })}

            {/* Peti Harta Karun di Ujung Peta */}
            <button
              type="button"
              disabled={!allDone || chestClaimed}
              onClick={onClaimChest}
              className={`px-7 py-5 rounded-3xl border-4 flex items-center gap-4 shadow-lg transition ${
                chestClaimed
                  ? 'bg-emerald-100 border-emerald-400 text-emerald-900 cursor-default'
                  : allDone
                    ? 'bg-gradient-to-r from-amber-400 to-yellow-300 border-white text-slate-900 ring-4 ring-amber-300 animate-bounce cursor-pointer'
                    : 'bg-white/80 border-dashed border-amber-400 text-slate-500 cursor-not-allowed'
              }`}
            >
              <span className="text-4xl">{chestClaimed ? '💎' : allDone ? '🎁' : '🧰'}</span>
              <div className="text-left">
                <div className="font-black text-base">
                  {chestClaimed
                    ? 'Harta Karun Sudah Diklaim!'
                    : allDone
                      ? 'Buka Peti Harta Karun!'
                      : 'Peti Harta Karun (+50 ⭐)'}
                </div>
                <div className="text-xs font-bold opacity-80">
                  {chestClaimed
                    ? 'Semua pulau di dunia ini sudah kamu taklukkan!'
                    : allDone
                      ? 'Klik sekarang untuk ambil hadiah +50 Bintang!'
                      : 'Taklukkan semua pulau di dunia ini untuk membukanya'}
                </div>
              </div>
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
