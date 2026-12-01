import React, { useMemo, useState } from 'react'
import confetti from 'canvas-confetti'
import { Award, CheckCircle2, Gift, Sparkles, Target, X } from 'lucide-react'
import { STICKERS } from '../data/questions'
import { playClick, playLevelUp } from '../utils/sound'

// ==========================================
// 1. STATE MISI HARIAN (PER HARI & PER AKUN)
// ==========================================
export interface DailyQuestState {
  date: string
  roundsPlayed: number
  correctToday: number
  arcadePlayed: number
  claimedIds: string[]
  spinTickets: number
}

export function getTodayKey(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function dailyStorageKey(userId?: number): string {
  return `petualangan_daily_v1_${userId || 'guest'}`
}

export function loadDailyQuestState(userId?: number): DailyQuestState {
  const today = getTodayKey()
  try {
    const raw = localStorage.getItem(dailyStorageKey(userId))
    if (raw) {
      const parsed = JSON.parse(raw) as DailyQuestState
      if (parsed.date === today) {
        return {
          date: today,
          roundsPlayed: parsed.roundsPlayed || 0,
          correctToday: parsed.correctToday || 0,
          arcadePlayed: parsed.arcadePlayed || 0,
          claimedIds: Array.isArray(parsed.claimedIds) ? parsed.claimedIds : [],
          spinTickets: typeof parsed.spinTickets === 'number' ? parsed.spinTickets : 1,
        }
      }
    }
  } catch {
    // abaikan storage rusak
  }
  return {
    date: today,
    roundsPlayed: 0,
    correctToday: 0,
    arcadePlayed: 0,
    claimedIds: [],
    spinTickets: 1, // 1 tiket gratis tiap hari baru!
  }
}

export function saveDailyQuestState(state: DailyQuestState, userId?: number) {
  try {
    localStorage.setItem(dailyStorageKey(userId), JSON.stringify(state))
  } catch {
    // abaikan
  }
}

export interface QuestDefinition {
  id: string
  title: string
  emoji: string
  target: number
  rewardStars: number
  getValue: (s: DailyQuestState) => number
}

export const DAILY_QUESTS: QuestDefinition[] = [
  {
    id: 'q-rounds',
    title: 'Selesaikan 2 Ronde Belajar',
    emoji: '🗺️',
    target: 2,
    rewardStars: 20,
    getValue: (s) => s.roundsPlayed,
  },
  {
    id: 'q-correct',
    title: 'Jawab 8 Soal Benar Hari Ini',
    emoji: '🎯',
    target: 8,
    rewardStars: 25,
    getValue: (s) => s.correctToday,
  },
  {
    id: 'q-arcade',
    title: 'Main 1x Mode Arkade / Boss',
    emoji: '⚡',
    target: 1,
    rewardStars: 15,
    getValue: (s) => s.arcadePlayed,
  },
]

// ==========================================
// 2. RODA KEBERUNTUNGAN (SPIN WHEEL MODAL)
// ==========================================
export interface SpinReward {
  label: string
  emoji: string
  color: string
  type: 'stars' | 'diamonds' | 'petxp' | 'sticker'
  amount: number
}

const WHEEL_REWARDS: SpinReward[] = [
  { label: '+15 Bintang', emoji: '⭐', color: '#f59e0b', type: 'stars', amount: 15 },
  { label: '+3 Berlian', emoji: '💎', color: '#06b6d4', type: 'diamonds', amount: 3 },
  { label: '+25 Bintang', emoji: '🌟', color: '#8b5cf6', type: 'stars', amount: 25 },
  { label: '+20 XP Pet', emoji: '🐾', color: '#10b981', type: 'petxp', amount: 20 },
  { label: 'JACKPOT +50 ⭐', emoji: '🏆', color: '#f43f5e', type: 'stars', amount: 50 },
  { label: 'Stiker Kejutan!', emoji: '🎁', color: '#ec4899', type: 'sticker', amount: 1 },
  { label: '+5 Berlian', emoji: '💠', color: '#0284c7', type: 'diamonds', amount: 5 },
  { label: '+10 Bintang', emoji: '✨', color: '#fb923c', type: 'stars', amount: 10 },
]

export const SpinWheelModal: React.FC<{
  open: boolean
  tickets: number
  muted: boolean
  onClose: () => void
  onWinReward: (reward: SpinReward) => string
}> = ({ open, tickets, muted, onClose, onWinReward }) => {
  const [spinning, setSpinning] = useState(false)
  const [rotation, setRotation] = useState(0)
  const [wonMsg, setWonMsg] = useState('')

  if (!open) return null

  const gradientStops = WHEEL_REWARDS.map((r, i) => {
    const start = (i * 360) / WHEEL_REWARDS.length
    const end = ((i + 1) * 360) / WHEEL_REWARDS.length
    return `${r.color} ${start}deg ${end}deg`
  }).join(', ')

  const handleSpin = () => {
    if (spinning || tickets <= 0) return
    playClick(muted)
    setWonMsg('')
    setSpinning(true)
    const pickedIdx = Math.floor(Math.random() * WHEEL_REWARDS.length)
    const sliceDeg = 360 / WHEEL_REWARDS.length
    // Pointer ada di atas (0 deg), jadi putar supaya slice pickedIdx mendarat tepat di atas
    const centerAngle = pickedIdx * sliceDeg + sliceDeg / 2
    const extraTurns = 360 * 5
    const nextRot = rotation - (rotation % 360) + extraTurns + (360 - centerAngle)
    setRotation(nextRot)

    setTimeout(() => {
      setSpinning(false)
      playLevelUp(muted)
      confetti({ particleCount: 120, spread: 90, origin: { y: 0.55 } })
      const prize = WHEEL_REWARDS[pickedIdx]
      const msg = onWinReward(prize)
      setWonMsg(msg)
    }, 3300)
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl border-4 border-amber-300 max-w-md w-full p-6 space-y-5 shadow-2xl animate-pop text-center relative">
        <button
          type="button"
          onClick={onClose}
          disabled={spinning}
          className="absolute right-4 top-4 p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer disabled:opacity-40"
        >
          <X size={18} />
        </button>

        <div>
          <h3 className="text-xl font-black text-slate-900 flex items-center justify-center gap-2">
            <span>🎡 Roda Keberuntungan</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Sisa Tiket Putar Hari Ini: <strong className="text-amber-600">{tickets} Tiket 🎟️</strong>
          </p>
        </div>

        {/* Roda */}
        <div className="relative mx-auto w-64 h-64 flex items-center justify-center">
          {/* Jarum Penunjuk */}
          <div className="absolute -top-2 z-20 text-2xl drop-shadow-md">🔻</div>
          <div
            className="w-60 h-60 rounded-full border-8 border-amber-400 shadow-xl relative overflow-hidden"
            style={{
              background: `conic-gradient(${gradientStops})`,
              transform: `rotate(${rotation}deg)`,
              transition: 'transform 3.2s cubic-bezier(0.15, 0.85, 0.25, 1)',
            }}
          >
            {WHEEL_REWARDS.map((r, i) => {
              const angle = i * (360 / WHEEL_REWARDS.length) + 360 / WHEEL_REWARDS.length / 2
              return (
                <div
                  key={i}
                  className="absolute inset-0 flex items-start justify-center pt-3 pointer-events-none"
                  style={{ transform: `rotate(${angle}deg)` }}
                >
                  <span className="text-xl drop-shadow-xs">{r.emoji}</span>
                </div>
              )
            })}
            <div className="absolute inset-0 m-auto w-12 h-12 rounded-full bg-white border-4 border-amber-400 shadow-md flex items-center justify-center text-lg">
              🌟
            </div>
          </div>
        </div>

        {wonMsg && (
          <div className="p-3 rounded-2xl bg-emerald-50 border-2 border-emerald-300 text-emerald-900 text-sm font-black animate-pop">
            {wonMsg}
          </div>
        )}

        <button
          type="button"
          onClick={handleSpin}
          disabled={spinning || tickets <= 0}
          className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-500 hover:to-orange-600 disabled:opacity-45 text-slate-950 font-black text-sm border-b-4 border-orange-700 cursor-pointer transition"
        >
          {spinning
            ? '🎡 Sedang Berputar...'
            : tickets > 0
              ? `Putar Roda! (-1 Tiket 🎟️)`
              : 'Tiket Habis — Selesaikan Misi Harian!'}
        </button>
      </div>
    </div>
  )
}

// ==========================================
// 3. PANEL MISI HARIAN & LENCANA PRESTASI
// ==========================================
export const DailyQuestAndBadgesBar: React.FC<{
  dailyState: DailyQuestState
  stars: number
  diamonds: number
  bestStreak: number
  petXp: number
  levelStars: Record<string, number>
  unlockedStickersCount: number
  muted: boolean
  onClaimQuest: (quest: QuestDefinition) => void
  onOpenSpin: () => void
}> = ({
  dailyState,
  stars,
  diamonds,
  bestStreak,
  petXp,
  levelStars,
  unlockedStickersCount,
  muted,
  onClaimQuest,
  onOpenSpin,
}) => {
  const threeStarCount = useMemo(
    () => Object.values(levelStars || {}).filter((s) => s >= 3).length,
    [levelStars]
  )

  const badges = [
    { id: 'b-star', emoji: '🌟', name: 'Pemburu Bintang', desc: '100+ ⭐', unlocked: stars >= 100 },
    { id: 'b-streak', emoji: '🔥', name: 'Raja Kombo', desc: '5x Beruntun', unlocked: bestStreak >= 5 },
    { id: 'b-island', emoji: '👑', name: 'Juara Pulau 3⭐', desc: '1+ Pulau 3⭐', unlocked: threeStarCount >= 1 },
    { id: 'b-pet', emoji: '🐾', name: 'Sahabat Pet', desc: '50+ XP Pet', unlocked: petXp >= 50 },
    { id: 'b-gem', emoji: '💎', name: 'Kolektor Berlian', desc: '15+ 💎', unlocked: diamonds >= 15 },
    {
      id: 'b-sticker',
      emoji: '🎨',
      name: 'Kolektor Stiker',
      desc: `3+ Stiker (${unlockedStickersCount}/${STICKERS.length})`,
      unlocked: unlockedStickersCount >= 3,
    },
  ]

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Kiri: Misi Harian & Roda Keberuntungan */}
      <div className="bg-white rounded-3xl border-2 border-amber-200 p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Target size={18} className="text-amber-600" />
            <h3 className="font-black text-sm text-slate-800">Misi Harian Hari Ini</h3>
          </div>
          <button
            type="button"
            onClick={() => {
              playClick(muted)
              onOpenSpin()
            }}
            className="px-3.5 py-1.5 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-500 hover:to-orange-600 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-xs cursor-pointer animate-pulse-soft"
          >
            <Gift size={14} />
            <span>🎡 Roda Hadiah ({dailyState.spinTickets})</span>
          </button>
        </div>

        <div className="space-y-2.5">
          {DAILY_QUESTS.map((q) => {
            const val = Math.min(q.target, q.getValue(dailyState))
            const pct = Math.round((val / q.target) * 100)
            const claimed = dailyState.claimedIds.includes(q.id)
            const ready = val >= q.target && !claimed
            return (
              <div
                key={q.id}
                className="p-2.5 rounded-2xl border border-slate-100 bg-slate-50 flex items-center justify-between gap-3 text-xs"
              >
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-slate-800 truncate">
                      {q.emoji} {q.title}
                    </span>
                    <span className="font-bold text-slate-500 shrink-0">
                      {val}/{q.target}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        claimed || ready ? 'bg-emerald-500' : 'bg-amber-400'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
                {claimed ? (
                  <span className="px-2.5 py-1 rounded-xl bg-emerald-100 text-emerald-800 font-black text-[11px] flex items-center gap-1 shrink-0">
                    <CheckCircle2 size={12} />
                    <span>Diklaim</span>
                  </span>
                ) : ready ? (
                  <button
                    type="button"
                    onClick={() => onClaimQuest(q)}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[11px] cursor-pointer shrink-0 animate-bounce"
                  >
                    Ambil +{q.rewardStars}⭐ &amp; 🎟️
                  </button>
                ) : (
                  <span className="px-2.5 py-1 rounded-xl bg-white border border-slate-200 text-slate-500 font-bold text-[11px] shrink-0">
                    +{q.rewardStars}⭐ +🎟️
                  </span>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* Kanan: Lencana Prestasi */}
      <div className="bg-white rounded-3xl border-2 border-indigo-200 p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Award size={18} className="text-indigo-600" />
            <h3 className="font-black text-sm text-slate-800">Lencana Prestasi Ksatria</h3>
          </div>
          <span className="text-[11px] font-black text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-full">
            {badges.filter((b) => b.unlocked).length}/{badges.length} Terbuka
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          {badges.map((b) => (
            <div
              key={b.id}
              className={`p-2.5 rounded-2xl border-2 text-center transition ${
                b.unlocked
                  ? 'bg-gradient-to-b from-amber-50 to-white border-amber-300 shadow-2xs'
                  : 'bg-slate-50 border-slate-100 opacity-50 grayscale'
              }`}
            >
              <div className="text-2xl">{b.emoji}</div>
              <div className="font-black text-[11px] text-slate-800 mt-1 leading-tight">
                {b.name}
              </div>
              <div className="text-[10px] text-slate-500 font-bold mt-0.5 flex items-center justify-center gap-0.5">
                {b.unlocked && <Sparkles size={10} className="text-amber-500" />}
                <span>{b.desc}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

