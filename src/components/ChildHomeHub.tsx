import React, { useMemo, useState } from 'react'
import {
  BookOpen,
  CheckCircle2,
  Gamepad2,
  Heart,
  Map as MapIcon,
  Play,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react'
import {
  PETS,
  type PetInfo,
  type Question,
  type QuestionType,
  type WorldId,
  type WorldInfo,
} from '../data/questions'
import type { ApiUser, MasterMapel } from '../api/client'
import { playClick } from '../utils/sound'
import {
  DailyQuestAndBadgesBar,
  type DailyQuestState,
  type QuestDefinition,
} from './QuestSpinBadges'

export type GameCategoryTab = 'all' | 'minigame' | 'map' | 'arcade'

/** Infer subject label when a local question omits mataPelajaran. */
export function getQuestionSubject(q: Question): string {
  if (q.mataPelajaran && q.mataPelajaran.trim()) return q.mataPelajaran.trim()
  switch (q.worldId) {
    case 'berhitung':
      return 'Berhitung'
    case 'alam':
      return 'Alam'
    case 'hijaiyah':
      return 'Hijaiyah'
    case 'akhlak':
      return 'PAI / Agama'
    default:
      return 'Umum'
  }
}

interface SubjectTheme {
  icon: string
  activeClass: string
  idleClass: string
  badgeClass: string
}

const SUBJECT_THEMES: Record<string, SubjectTheme> = {
  Berhitung: {
    icon: '🧮',
    activeClass: 'bg-gradient-to-br from-sky-500 to-blue-600 text-white border-blue-700 ring-4 ring-sky-200',
    idleClass: 'bg-sky-50 hover:bg-sky-100 text-sky-900 border-sky-200',
    badgeClass: 'bg-sky-200/80 text-sky-900',
  },
  Matematika: {
    icon: '📐',
    activeClass: 'bg-gradient-to-br from-indigo-500 to-blue-600 text-white border-indigo-700 ring-4 ring-indigo-200',
    idleClass: 'bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border-indigo-200',
    badgeClass: 'bg-indigo-200/80 text-indigo-900',
  },
  Alam: {
    icon: '🌿',
    activeClass: 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white border-teal-700 ring-4 ring-emerald-200',
    idleClass: 'bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border-emerald-200',
    badgeClass: 'bg-emerald-200/80 text-emerald-900',
  },
  IPA: {
    icon: '🔬',
    activeClass: 'bg-gradient-to-br from-teal-500 to-cyan-600 text-white border-cyan-700 ring-4 ring-teal-200',
    idleClass: 'bg-teal-50 hover:bg-teal-100 text-teal-900 border-teal-200',
    badgeClass: 'bg-teal-200/80 text-teal-900',
  },
  IPS: {
    icon: '🌍',
    activeClass: 'bg-gradient-to-br from-cyan-500 to-sky-600 text-white border-sky-700 ring-4 ring-cyan-200',
    idleClass: 'bg-cyan-50 hover:bg-cyan-100 text-cyan-900 border-cyan-200',
    badgeClass: 'bg-cyan-200/80 text-cyan-900',
  },
  Hijaiyah: {
    icon: '📖',
    activeClass: 'bg-gradient-to-br from-amber-500 to-orange-500 text-white border-orange-600 ring-4 ring-amber-200',
    idleClass: 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-200',
    badgeClass: 'bg-amber-200/80 text-amber-900',
  },
  'PAI / Agama': {
    icon: '🕌',
    activeClass: 'bg-gradient-to-br from-purple-500 to-fuchsia-600 text-white border-purple-700 ring-4 ring-purple-200',
    idleClass: 'bg-purple-50 hover:bg-purple-100 text-purple-900 border-purple-200',
    badgeClass: 'bg-purple-200/80 text-purple-900',
  },
  'Bahasa Indonesia': {
    icon: '✏️',
    activeClass: 'bg-gradient-to-br from-rose-500 to-pink-600 text-white border-rose-700 ring-4 ring-rose-200',
    idleClass: 'bg-rose-50 hover:bg-rose-100 text-rose-900 border-rose-200',
    badgeClass: 'bg-rose-200/80 text-rose-900',
  },
  'Bahasa Inggris': {
    icon: '🇬🇧',
    activeClass: 'bg-gradient-to-br from-violet-500 to-indigo-600 text-white border-violet-700 ring-4 ring-violet-200',
    idleClass: 'bg-violet-50 hover:bg-violet-100 text-violet-900 border-violet-200',
    badgeClass: 'bg-violet-200/80 text-violet-900',
  },
}

const DEFAULT_SUBJECT_THEME: SubjectTheme = {
  icon: '🎯',
  activeClass: 'bg-gradient-to-br from-amber-500 to-orange-500 text-white border-orange-600 ring-4 ring-amber-200',
  idleClass: 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200',
  badgeClass: 'bg-slate-200 text-slate-700',
}

interface MiniGameCardMeta {
  type: QuestionType | 'ALL'
  title: string
  subtitle: string
  emoji: string
  gradient: string
  border: string
}

const MINI_GAME_MODES: MiniGameCardMeta[] = [
  {
    type: 'ALL',
    title: 'Kuis Campur Acak',
    subtitle: 'Semua tipe soal diacak seru!',
    emoji: '🎲',
    gradient: 'from-sky-500 to-indigo-600',
    border: 'border-indigo-700',
  },
  {
    type: 'balloon',
    title: 'Pecah Balon',
    subtitle: 'Ketuk balon jawaban yang tepat!',
    emoji: '🎈',
    gradient: 'from-rose-400 to-pink-600',
    border: 'border-pink-700',
  },
  {
    type: 'order',
    title: 'Susun Urutan',
    subtitle: 'Urutkan kartu dari awal ke akhir!',
    emoji: '🔢',
    gradient: 'from-amber-400 to-orange-500',
    border: 'border-orange-600',
  },
  {
    type: 'match',
    title: 'Pasangkan Kartu',
    subtitle: 'Cocokkan gambar & pasangan!',
    emoji: '🧩',
    gradient: 'from-emerald-400 to-teal-600',
    border: 'border-teal-700',
  },
  {
    type: 'multi',
    title: 'Pilih Banyak',
    subtitle: 'Temukan lebih dari satu jawaban!',
    emoji: '☑️',
    gradient: 'from-violet-500 to-purple-600',
    border: 'border-purple-700',
  },
  {
    type: 'truefalse',
    title: 'Benar / Salah',
    subtitle: 'Tebak pernyataan benar atau salah!',
    emoji: '✅',
    gradient: 'from-cyan-500 to-blue-600',
    border: 'border-blue-700',
  },
  {
    type: 'choice',
    title: 'Pilihan Ganda',
    subtitle: 'Pilih satu jawaban paling benar!',
    emoji: '📝',
    gradient: 'from-fuchsia-500 to-pink-600',
    border: 'border-pink-700',
  },
]

interface ChildHomeHubProps {
  authUser: ApiUser | null
  muted: boolean
  stars: number
  diamonds: number
  bestStreak: number
  completedLevels: string[]
  levelStars?: Record<string, number>
  petId: string
  petXp: number
  petBounce: boolean
  activePet: PetInfo
  activePetStage: PetInfo['stages'][number]
  nextPetStage: PetInfo['stages'][number] | null
  visibleQuestions: Question[]
  worlds: WorldInfo[]
  masterMapel: MasterMapel[]
  selectedMapel: string
  dailyState: DailyQuestState
  unlockedStickersCount: number
  onClaimQuest: (quest: QuestDefinition) => void
  onOpenSpin: () => void
  onSelectMapel: (mapel: string) => void
  onSelectPet: (petId: string) => void
  onFeedPet: () => void
  onOpenMap: (worldId: WorldId) => void
  onStartQuickPlay: (gameType: QuestionType | 'ALL', title: string, emoji: string) => void
  onOpenArcade: (
    mode: 'timeattack' | 'memory' | 'duel' | 'boss' | 'meteor' | 'scramble'
  ) => void
}

export const ChildHomeHub: React.FC<ChildHomeHubProps> = ({
  authUser,
  muted,
  stars,
  diamonds,
  bestStreak,
  completedLevels,
  levelStars = {},
  petId,
  petXp,
  petBounce,
  activePet,
  activePetStage,
  nextPetStage,
  visibleQuestions,
  worlds,
  masterMapel,
  selectedMapel,
  dailyState,
  unlockedStickersCount,
  onClaimQuest,
  onOpenSpin,
  onSelectMapel,
  onSelectPet,
  onFeedPet,
  onOpenMap,
  onStartQuickPlay,
  onOpenArcade,
}) => {
  const [gameTab, setGameTab] = useState<GameCategoryTab>('all')

  // Daftar pelajaran yang tersedia pada pool soal anak saat ini
  const subjectEntries = useMemo(() => {
    const counts = new Map<string, number>()
    visibleQuestions.forEach((q) => {
      const subj = getQuestionSubject(q)
      counts.set(subj, (counts.get(subj) || 0) + 1)
    })

    const iconMap = new Map<string, string>()
    masterMapel.forEach((m) => iconMap.set(m.nama, m.ikon))

    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => {
        const theme = SUBJECT_THEMES[name] || DEFAULT_SUBJECT_THEME
        return {
          name,
          count,
          icon: iconMap.get(name) || theme.icon,
          theme,
        }
      })
  }, [visibleQuestions, masterMapel])

  const activeMapel =
    selectedMapel !== 'ALL' && !subjectEntries.some((s) => s.name === selectedMapel)
      ? 'ALL'
      : selectedMapel

  // Soal terfilter sesuai pelajaran yang dipilih anak
  const mapelQuestions = useMemo(() => {
    if (activeMapel === 'ALL') return visibleQuestions
    return visibleQuestions.filter((q) => getQuestionSubject(q) === activeMapel)
  }, [visibleQuestions, activeMapel])

  // Mini-game yang tersedia pada pelajaran terpilih
  const availableMiniGames = useMemo(() => {
    return MINI_GAME_MODES.map((meta) => {
      const count =
        meta.type === 'ALL'
          ? mapelQuestions.length
          : mapelQuestions.filter((q) => (q.type || 'choice') === meta.type).length
      return { ...meta, count }
    }).filter((item) => item.count > 0)
  }, [mapelQuestions])

  // Dunia yang relevan dengan soal & pelajaran terpilih
  const visibleWorlds = useMemo(() => {
    return worlds
      .map((w) => {
        const worldQs = mapelQuestions.filter((q) => q.worldId === w.id)
        const levels = Array.from(new Set(worldQs.map((q) => q.level))).sort((a, b) => a - b)
        const doneCount = levels.filter((lvl) =>
          completedLevels.includes(`${w.id}-${lvl}`)
        ).length
        return { world: w, worldQs, levels, doneCount }
      })
      .filter((entry) => entry.worldQs.length > 0)
  }, [worlds, mapelQuestions, completedLevels])

  const modeBadgeLabel =
    authUser?.target_mode === 'FORMAL'
      ? `🏫 Sekolah ${authUser.jenjang || 'UMUM'}${
          authUser.kelas && authUser.kelas !== 'SEMUA' ? ` • ${authUser.kelas}` : ''
        }`
      : '🎈 Mode Petualangan Bebas'

  const firstName = authUser?.nama_lengkap?.split(' ')[0] || 'Ksatria'

  return (
    <div className="space-y-6 animate-pop">
      {/* 1. HERO BANNER KSATRIA + KARTU TEMAN BELAJAR */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Hero Banner */}
        <div className="lg:col-span-2 relative overflow-hidden rounded-3xl bg-gradient-to-br from-sky-500 via-indigo-500 to-purple-600 text-white p-6 shadow-xl border-b-4 border-indigo-800/40 flex flex-col justify-between gap-4">
          {/* Dekorasi Latar Ceria */}
          <div className="pointer-events-none select-none absolute -right-4 -top-4 text-8xl opacity-15 animate-float-slow">
            🏰
          </div>
          <div className="pointer-events-none select-none absolute right-24 bottom-3 text-5xl opacity-15 animate-float">
            ✨
          </div>

          <div className="relative z-10 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-xs text-xs font-extrabold">
                <Sparkles size={13} className="text-amber-300" />
                <span>{modeBadgeLabel}</span>
              </span>
              {authUser?.mata_pelajaran_fokus && (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-400 text-slate-900 text-[11px] font-black">
                  🎯 Fokus: {authUser.mata_pelajaran_fokus}
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              Halo, {firstName}! Yuk Main &amp; Belajar 🚀
            </h1>
            <p className="text-xs sm:text-sm text-sky-100 max-w-xl font-medium">
              Pilih pelajaran kesukaanmu di bawah, lalu mainkan kuis balon, susun urutan, peta harta karun, atau lomba arkade!
            </p>
          </div>

          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-2 bg-white/15 backdrop-blur-xs px-3.5 py-2 rounded-2xl">
                <Trophy size={20} className="text-amber-300" />
                <div>
                  <div className="text-[10px] text-sky-100 font-bold">Rekor Kombo</div>
                  <div className="text-sm font-black">{bestStreak}x Benar</div>
                </div>
              </div>
              <div className="flex items-center gap-2 bg-white/15 backdrop-blur-xs px-3.5 py-2 rounded-2xl">
                <CheckCircle2 size={20} className="text-emerald-300" />
                <div>
                  <div className="text-[10px] text-sky-100 font-bold">Pulau Selesai</div>
                  <div className="text-sm font-black">{completedLevels.length} Level</div>
                </div>
              </div>
            </div>

            {mapelQuestions.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  onStartQuickPlay(
                    'ALL',
                    activeMapel === 'ALL' ? 'Main Acak Semua Pelajaran' : `Main Acak ${activeMapel}`,
                    '🎲'
                  )
                }
                className="px-5 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-900 font-black text-xs sm:text-sm shadow-md border-b-4 border-amber-600 active:translate-y-0.5 transition flex items-center gap-2 cursor-pointer animate-pulse-soft"
              >
                <Play size={16} className="fill-slate-900" />
                <span>Main Acak Sekarang!</span>
              </button>
            )}
          </div>
        </div>

        {/* Kartu Teman Belajar (Virtual Pet) */}
        <div className="bg-white rounded-3xl border-2 border-amber-200 border-b-4 p-5 shadow-sm flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-600 flex items-center gap-1">
              <Heart size={13} className="fill-rose-500 text-rose-500" />
              Teman Belajar
            </span>
            <div className="flex items-center gap-1">
              {PETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    playClick(muted)
                    onSelectPet(p.id)
                  }}
                  className={`w-8 h-8 rounded-xl text-base flex items-center justify-center cursor-pointer transition ${
                    petId === p.id
                      ? 'bg-amber-200 ring-2 ring-amber-400 scale-105'
                      : 'bg-slate-100 hover:bg-slate-200'
                  }`}
                  title={p.name}
                >
                  {p.stages[1].emoji}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3.5">
            <div
              className={`w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-50 to-orange-50 border-2 border-amber-200 flex items-center justify-center text-4xl shrink-0 transition-transform ${
                petBounce ? 'scale-125 -translate-y-2' : 'animate-float'
              }`}
            >
              {activePetStage.emoji}
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-black text-sm text-slate-800 truncate">{activePet.name}</div>
              <div className="text-[11px] font-bold text-emerald-700">{activePetStage.name}</div>
              <div className="mt-1.5 space-y-1">
                <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-400 to-rose-500 rounded-full transition-all"
                    style={{
                      width: nextPetStage
                        ? `${Math.min(100, Math.round((petXp / nextPetStage.minXp) * 100))}%`
                        : '100%',
                    }}
                  />
                </div>
                <div className="text-[10px] font-bold text-slate-400">
                  {nextPetStage
                    ? `XP ${petXp}/${nextPetStage.minXp} menuju ${nextPetStage.name}`
                    : 'Level Maksimal! Juara Sejati 👑'}
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onFeedPet}
            disabled={stars < 10}
            className={`w-full py-2.5 rounded-2xl font-black text-xs transition flex items-center justify-center gap-1.5 cursor-pointer ${
              stars >= 10
                ? 'bg-amber-400 hover:bg-amber-500 text-slate-900 border-b-4 border-amber-600 active:translate-y-0.5'
                : 'bg-slate-100 text-slate-400 cursor-not-allowed'
            }`}
          >
            <span>🍎 Beri Makan (10 ⭐)</span>
          </button>
        </div>
      </div>

      {/* 1B. MISI HARIAN, RODA KEBERUNTUNGAN & LENCANA PRESTASI */}
      <DailyQuestAndBadgesBar
        dailyState={dailyState}
        stars={stars}
        diamonds={diamonds}
        bestStreak={bestStreak}
        petXp={petXp}
        levelStars={levelStars}
        unlockedStickersCount={unlockedStickersCount}
        muted={muted}
        onClaimQuest={onClaimQuest}
        onOpenSpin={onOpenSpin}
      />

      {/* 2. LANGKAH 1: PILIH PELAJARAN */}
      <section className="bg-white/90 backdrop-blur-xs rounded-3xl border-2 border-sky-200 p-4 sm:p-5 shadow-sm space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-xl bg-sky-500 text-white font-black text-xs flex items-center justify-center shadow-2xs">
              1
            </span>
            <div>
              <h2 className="text-sm sm:text-base font-black text-slate-800 flex items-center gap-1.5">
                <BookOpen size={17} className="text-sky-600" />
                <span>Pilih Pelajaran</span>
              </h2>
              <p className="text-[11px] text-slate-500 font-semibold">
                Ketuk pelajaran untuk menyaring permainan &amp; peta belajar.
              </p>
            </div>
          </div>

          <span className="px-3 py-1 rounded-full bg-sky-100 text-sky-800 text-[11px] font-black">
            {mapelQuestions.length} Tantangan Siap
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
          {/* Opsi Semua Pelajaran */}
          <button
            type="button"
            onClick={() => {
              playClick(muted)
              onSelectMapel('ALL')
            }}
            className={`p-3 rounded-2xl border-2 border-b-4 text-left transition cursor-pointer active:translate-y-0.5 flex items-center gap-2.5 ${
              activeMapel === 'ALL'
                ? 'bg-gradient-to-br from-slate-800 to-indigo-900 text-white border-slate-950 ring-4 ring-sky-200'
                : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200'
            }`}
          >
            <span className="text-2xl shrink-0">🌟</span>
            <div className="min-w-0 flex-1">
              <div className="font-black text-xs truncate">Semua</div>
              <div
                className={`text-[10px] font-bold ${
                  activeMapel === 'ALL' ? 'text-sky-200' : 'text-slate-500'
                }`}
              >
                {visibleQuestions.length} Soal
              </div>
            </div>
          </button>

          {subjectEntries.map((subj) => {
            const isSelected = activeMapel === subj.name
            return (
              <button
                key={subj.name}
                type="button"
                onClick={() => {
                  playClick(muted)
                  onSelectMapel(subj.name)
                }}
                className={`p-3 rounded-2xl border-2 border-b-4 text-left transition cursor-pointer active:translate-y-0.5 flex items-center gap-2.5 ${
                  isSelected ? subj.theme.activeClass : subj.theme.idleClass
                }`}
              >
                <span className="text-2xl shrink-0">{subj.icon}</span>
                <div className="min-w-0 flex-1">
                  <div className="font-black text-xs truncate">{subj.name}</div>
                  <div
                    className={`text-[10px] font-bold ${
                      isSelected ? 'text-white/85' : 'opacity-75'
                    }`}
                  >
                    {subj.count} Soal
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      </section>

      {/* 3. LANGKAH 2: PILIH PERMAINAN */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-xl bg-amber-500 text-white font-black text-xs flex items-center justify-center shadow-2xs">
              2
            </span>
            <div>
              <h2 className="text-sm sm:text-base font-black text-slate-800 flex items-center gap-1.5">
                <Gamepad2 size={18} className="text-amber-600" />
                <span>
                  Pilih Permainan{' '}
                  {activeMapel !== 'ALL' && (
                    <span className="text-sky-600">• {activeMapel}</span>
                  )}
                </span>
              </h2>
              <p className="text-[11px] text-slate-500 font-semibold">
                Mainkan mini-game pilihan, jelajahi peta pulau, atau lomba arkade!
              </p>
            </div>
          </div>

          {/* Filter Tab Kategori Permainan */}
          <div className="inline-flex flex-wrap gap-1.5 bg-white p-1.5 rounded-2xl border-2 border-slate-200 shadow-2xs">
            {[
              { id: 'all' as const, label: '🌟 Semua' },
              { id: 'minigame' as const, label: '🕹️ Mini-Game' },
              { id: 'map' as const, label: '🗺️ Peta Pulau' },
              { id: 'arcade' as const, label: '⚡ Arkade' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  playClick(muted)
                  setGameTab(tab.id)
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer ${
                  gameTab === tab.id
                    ? 'bg-gradient-to-r from-amber-400 to-orange-400 text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* KATEGORI A: PILIH MINI-GAME LANGSUNG */}
        {(gameTab === 'all' || gameTab === 'minigame') && (
          <div className="space-y-3">
            <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <span>🕹️</span>
              <span>
                Pilih Gaya Bermain ({activeMapel === 'ALL' ? 'Semua Pelajaran' : activeMapel})
              </span>
            </div>

            {availableMiniGames.length === 0 ? (
              <div className="bg-white rounded-3xl border-2 border-dashed border-slate-300 p-6 text-center text-xs font-bold text-slate-500">
                Belum ada soal pada pelajaran ini. Coba pilih pelajaran lain!
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {availableMiniGames.map((mg) => (
                  <button
                    key={mg.type}
                    type="button"
                    onClick={() =>
                      onStartQuickPlay(
                        mg.type,
                        `${mg.title}${activeMapel !== 'ALL' ? ` • ${activeMapel}` : ''}`,
                        mg.emoji
                      )
                    }
                    className={`group rounded-3xl bg-gradient-to-br ${mg.gradient} text-white p-4 text-left shadow-md border-b-4 ${mg.border} hover:-translate-y-0.5 active:translate-y-0.5 transition cursor-pointer flex flex-col justify-between gap-3`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="w-12 h-12 rounded-2xl bg-white/25 backdrop-blur-xs flex items-center justify-center text-2xl group-hover:scale-110 transition">
                        {mg.emoji}
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-white/20 text-[10px] font-black">
                        {mg.count} Soal
                      </span>
                    </div>
                    <div>
                      <div className="font-black text-base leading-tight">{mg.title}</div>
                      <div className="text-[11px] text-white/90 mt-0.5">{mg.subtitle}</div>
                    </div>
                    <div className="inline-flex items-center gap-1 text-[11px] font-black bg-white/20 self-start px-3 py-1 rounded-full">
                      <Play size={11} className="fill-white" />
                      <span>Mainkan</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* KATEGORI B: PETA PETUALANGAN PULAU */}
        {(gameTab === 'all' || gameTab === 'map') && (
          <div className="space-y-3">
            <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <MapIcon size={14} className="text-amber-600" />
              <span>Peta Petualangan Pulau (Kumpulkan Harta Karun)</span>
            </div>

            {visibleWorlds.length === 0 ? (
              <div className="bg-white rounded-3xl border-2 border-dashed border-slate-300 p-6 text-center space-y-1 text-xs font-bold text-slate-500">
                <div>
                  Belum ada Dunia/Pulau dengan soal untuk{' '}
                  <span className="text-slate-700">{modeBadgeLabel}</span>
                  {activeMapel !== 'ALL' ? ` • ${activeMapel}` : ''}.
                </div>
                <div className="text-[11px] text-slate-400">
                  Minta Orang Tua atau Superadmin menambahkan soal untuk tingkat kelas ini.
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {visibleWorlds.map(({ world: w, worldQs, levels, doneCount }) => {
                  const allDone = levels.length > 0 && doneCount === levels.length
                  const pct = levels.length > 0 ? Math.round((doneCount / levels.length) * 100) : 0

                  return (
                    <div
                      key={w.id}
                      className="bg-white rounded-3xl border-2 border-slate-200 border-b-4 shadow-sm overflow-hidden flex flex-col justify-between hover:border-amber-300 transition"
                    >
                      <div className={`p-5 bg-gradient-to-r ${w.gradient} text-white flex items-center gap-4`}>
                        <div className="w-14 h-14 rounded-2xl bg-white/25 backdrop-blur-xs flex items-center justify-center text-3xl shrink-0">
                          {w.emoji}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-lg font-black truncate">{w.title}</h3>
                            <span className="px-2.5 py-0.5 rounded-full bg-white/25 text-[10px] font-black shrink-0">
                              {worldQs.length} Soal
                            </span>
                          </div>
                          <p className="text-xs text-white/90 truncate">{w.subtitle}</p>
                        </div>
                      </div>

                      <div className="p-5 bg-gradient-to-b from-slate-50/70 to-white space-y-3.5">
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs font-bold text-slate-600">
                            <span>
                              Progress Pulau: {doneCount} / {levels.length} Selesai
                            </span>
                            <span>{allDone ? '🏆 Lengkap!' : '🗺️ Siap Jelajah'}</span>
                          </div>
                          <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-emerald-400 to-teal-500 rounded-full transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>

                        {levels.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {levels.slice(0, 6).map((lvl) => {
                              const key = `${w.id}-${lvl}`
                              const done = completedLevels.includes(key)
                              const st = typeof levelStars[key] === 'number' ? levelStars[key] : done ? 3 : 0
                              return (
                                <span
                                  key={lvl}
                                  className={`px-2.5 py-1 rounded-xl text-[10px] font-black ${
                                    done
                                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                      : 'bg-amber-50 text-amber-800 border border-amber-200'
                                  }`}
                                >
                                  {done ? '⭐'.repeat(st) + '☆'.repeat(Math.max(0, 3 - st)) : '🏝️'} Pulau {lvl}
                                </span>
                              )
                            })}
                            {levels.length > 6 && (
                              <span className="px-2.5 py-1 rounded-xl text-[10px] font-black bg-slate-100 text-slate-600 border border-slate-200">
                                +{levels.length - 6} Level lagi
                              </span>
                            )}
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() => onOpenMap(w.id)}
                          className="w-full py-3 px-5 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 hover:from-amber-500 hover:to-orange-500 text-slate-900 font-black text-sm border-b-4 border-orange-500 shadow-xs transition flex items-center justify-center gap-2 cursor-pointer active:translate-y-0.5"
                        >
                          <span>🗺️ Buka Peta Harta Karun</span>
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {/* KATEGORI C: MODE GAME ARKADE & AKSI SERU */}
        {(gameTab === 'all' || gameTab === 'arcade') && (
          <div className="space-y-3">
            <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Zap size={14} className="text-rose-500 fill-rose-500" />
              <span>Mode Game Arkade &amp; Aksi Seru (Pakai Soal Pelajaranmu!)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <button
                type="button"
                onClick={() => {
                  playClick(muted)
                  onOpenArcade('boss')
                }}
                className="group p-5 rounded-3xl bg-gradient-to-br from-red-600 via-rose-600 to-orange-500 text-white text-left shadow-md border-b-4 border-red-900 hover:-translate-y-0.5 active:translate-y-0.5 transition cursor-pointer flex items-center gap-3.5"
              >
                <span className="text-4xl group-hover:scale-110 transition">🐉</span>
                <div className="flex-1 min-w-0">
                  <div className="font-black text-base">Pertarungan Boss</div>
                  <div className="text-[11px] text-rose-100">Kalahkan Naga &amp; Robot dengan kombo!</div>
                  <span className="inline-block mt-1.5 px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-black">
                    BARU • +45 ⭐ &amp; +5 💎
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  playClick(muted)
                  onOpenArcade('meteor')
                }}
                className="group p-5 rounded-3xl bg-gradient-to-br from-slate-800 via-indigo-700 to-blue-600 text-white text-left shadow-md border-b-4 border-indigo-950 hover:-translate-y-0.5 active:translate-y-0.5 transition cursor-pointer flex items-center gap-3.5"
              >
                <span className="text-4xl group-hover:scale-110 transition">☄️</span>
                <div className="flex-1 min-w-0">
                  <div className="font-black text-base">Hujan Meteor</div>
                  <div className="text-[11px] text-indigo-100">Tangkap meteor jawaban sebelum jatuh!</div>
                  <span className="inline-block mt-1.5 px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-black">
                    BARU • +48 ⭐ &amp; +4 💎
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  playClick(muted)
                  onOpenArcade('scramble')
                }}
                className="group p-5 rounded-3xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white text-left shadow-md border-b-4 border-teal-800 hover:-translate-y-0.5 active:translate-y-0.5 transition cursor-pointer flex items-center gap-3.5"
              >
                <span className="text-4xl group-hover:scale-110 transition">🔤</span>
                <div className="flex-1 min-w-0">
                  <div className="font-black text-base">Susun Kata &amp; Eja</div>
                  <div className="text-[11px] text-emerald-100">Rangkai huruf acak jadi kata benar!</div>
                  <span className="inline-block mt-1.5 px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-black">
                    BARU • +35 ⭐ &amp; +3 💎
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  playClick(muted)
                  onOpenArcade('timeattack')
                }}
                className="group p-5 rounded-3xl bg-gradient-to-br from-rose-500 to-pink-600 text-white text-left shadow-md border-b-4 border-rose-800 hover:-translate-y-0.5 active:translate-y-0.5 transition cursor-pointer flex items-center gap-3.5"
              >
                <span className="text-4xl group-hover:scale-110 transition">⚡</span>
                <div className="flex-1 min-w-0">
                  <div className="font-black text-base">Kilat 30 Detik</div>
                  <div className="text-[11px] text-rose-100">Jawab cepat berhadiah bintang!</div>
                  <span className="inline-block mt-1.5 px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-black">
                    +⭐ &amp; +💎
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  playClick(muted)
                  onOpenArcade('memory')
                }}
                className="group p-5 rounded-3xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white text-left shadow-md border-b-4 border-purple-800 hover:-translate-y-0.5 active:translate-y-0.5 transition cursor-pointer flex items-center gap-3.5"
              >
                <span className="text-4xl group-hover:scale-110 transition">🃏</span>
                <div className="flex-1 min-w-0">
                  <div className="font-black text-base">Kartu Memori</div>
                  <div className="text-[11px] text-indigo-100">Buka &amp; cocokkan pasangan kartu!</div>
                  <span className="inline-block mt-1.5 px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-black">
                    +25 ⭐ &amp; +3 💎
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  playClick(muted)
                  onOpenArcade('duel')
                }}
                className="group p-5 rounded-3xl bg-gradient-to-br from-amber-500 to-orange-600 text-white text-left shadow-md border-b-4 border-orange-800 hover:-translate-y-0.5 active:translate-y-0.5 transition cursor-pointer flex items-center gap-3.5"
              >
                <span className="text-4xl group-hover:scale-110 transition">👥</span>
                <div className="flex-1 min-w-0">
                  <div className="font-black text-base">Duel 2 Pemain</div>
                  <div className="text-[11px] text-amber-100">Lomba cepat di 1 layar berdua!</div>
                  <span className="inline-block mt-1.5 px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-black">
                    +20 ⭐ &amp; +2 💎
                  </span>
                </div>
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}

