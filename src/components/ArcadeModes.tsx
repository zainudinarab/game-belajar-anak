import React, { useEffect, useMemo, useState } from 'react'
import confetti from 'canvas-confetti'
import { ArrowLeft, RotateCcw, Timer, Trophy, Users } from 'lucide-react'
import type { Question } from '../data/questions'
import { playClick, playCorrect, playLevelUp, playWrong } from '../utils/sound'

// ==========================================
// 1. HELPER SOAL CEPAT (PAKAI BANK SOAL + FALLBACK HITUNG)
// ==========================================
export interface QuickQ {
  prompt: string
  emoji?: string
  subject?: string
  options: string[]
  correctIndex: number
}

export function generateQuickMath(): QuickQ {
  const isAdd = Math.random() > 0.35
  const a = Math.floor(Math.random() * 9) + 1
  const b = Math.floor(Math.random() * 9) + 1
  if (isAdd) {
    const ans = a + b
    const opts = new Set<number>([ans])
    while (opts.size < 4) {
      opts.add(Math.max(1, ans + Math.floor(Math.random() * 7) - 3))
    }
    const arr = Array.from(opts).sort(() => Math.random() - 0.5)
    return {
      prompt: `${a} + ${b} = ?`,
      emoji: '🧮',
      subject: 'Berhitung Kilat',
      options: arr.map(String),
      correctIndex: arr.indexOf(ans),
    }
  } else {
    const big = Math.max(a, b) + 2
    const small = Math.min(a, b)
    const ans = big - small
    const opts = new Set<number>([ans])
    while (opts.size < 4) {
      opts.add(Math.max(0, ans + Math.floor(Math.random() * 6) - 2))
    }
    const arr = Array.from(opts).sort(() => Math.random() - 0.5)
    return {
      prompt: `${big} - ${small} = ?`,
      emoji: '🧮',
      subject: 'Berhitung Kilat',
      options: arr.map(String),
      correctIndex: arr.indexOf(ans),
    }
  }
}

export function pickArcadeQuestion(pool: Question[] = []): QuickQ {
  const usable = pool.filter(
    (q) =>
      (q.type === 'choice' || q.type === 'balloon' || q.type === 'truefalse' || !q.type) &&
      Array.isArray(q.options) &&
      q.options.length >= 2 &&
      q.correctIndex >= 0 &&
      q.correctIndex < q.options.length
  )
  if (usable.length === 0) return generateQuickMath()
  const chosen = usable[Math.floor(Math.random() * usable.length)]
  const indexed = chosen.options.map((text, i) => ({
    text,
    isRight: i === chosen.correctIndex,
  }))
  indexed.sort(() => Math.random() - 0.5)
  return {
    prompt: chosen.prompt,
    emoji: chosen.emoji,
    subject: chosen.mataPelajaran || 'Bank Soal',
    options: indexed.map((o) => o.text),
    correctIndex: Math.max(0, indexed.findIndex((o) => o.isRight)),
  }
}

export const TimeAttackGame: React.FC<{
  muted: boolean
  questions?: Question[]
  onBack: () => void
  onEarnStars: (stars: number, correct?: number, total?: number) => void
}> = ({ muted, questions = [], onBack, onEarnStars }) => {
  const [timeLeft, setTimeLeft] = useState(30)
  const [score, setScore] = useState(0)
  const [attempts, setAttempts] = useState(0)
  const [q, setQ] = useState<QuickQ>(() => pickArcadeQuestion(questions))
  const [finished, setFinished] = useState(false)

  useEffect(() => {
    if (finished) return
    if (timeLeft <= 0) {
      setFinished(true)
      playLevelUp(muted)
      if (score > 0 || attempts > 0) {
        onEarnStars(score * 5, score, Math.max(attempts, score))
        if (score > 0) confetti({ particleCount: 90, spread: 80, origin: { y: 0.6 } })
      }
      return
    }
    const t = setTimeout(() => setTimeLeft((s) => s - 1), 1000)
    return () => clearTimeout(t)
  }, [timeLeft, finished])

  const handlePick = (idx: number) => {
    if (finished) return
    setAttempts((a) => a + 1)
    if (idx === q.correctIndex) {
      playCorrect(muted)
      setScore((s) => s + 1)
    } else {
      playWrong(muted)
    }
    setQ(pickArcadeQuestion(questions))
  }

  const handleRestart = () => {
    playClick(muted)
    setTimeLeft(30)
    setScore(0)
    setAttempts(0)
    setFinished(false)
    setQ(pickArcadeQuestion(questions))
  }

  return (
    <div className="max-w-xl mx-auto space-y-5 animate-pop">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 rounded-2xl bg-white border-2 border-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft size={16} />
          <span>Kembali</span>
        </button>
        <div className="px-4 py-1.5 rounded-2xl bg-rose-100 text-rose-800 font-black text-xs flex items-center gap-1.5">
          <Timer size={15} />
          <span>{timeLeft} Detik</span>
        </div>
        <div className="px-4 py-1.5 rounded-2xl bg-amber-100 text-amber-800 font-black text-xs">
          Skor: {score}
        </div>
      </div>

      {finished ? (
        <div className="bg-white rounded-3xl border-4 border-amber-300 p-8 text-center space-y-4 shadow-lg">
          <div className="text-6xl">⚡🏆</div>
          <h2 className="text-2xl font-black text-slate-800">Waktu Habis!</h2>
          <p className="text-sm text-slate-600">
            Kamu menjawab benar <strong>{score} soal</strong> dalam 30 detik dan mendapat{' '}
            <strong className="text-amber-600">+{score * 5} Bintang ⭐</strong>!
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleRestart}
              className="px-5 py-3 rounded-2xl bg-amber-400 hover:bg-amber-500 text-slate-900 font-black text-sm flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw size={16} />
              <span>Main Lagi</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-3xl border-2 border-rose-200 p-6 sm:p-8 text-center space-y-6 shadow-md">
          <div className="text-xs font-extrabold uppercase tracking-wider text-rose-500 flex items-center justify-center gap-2">
            <span>Jawab Secepat Kilat!</span>
            {q.subject && (
              <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700 normal-case">
                {q.subject}
              </span>
            )}
          </div>
          <div className="space-y-2 py-2">
            {q.emoji && <div className="text-4xl">{q.emoji}</div>}
            <div className="text-xl sm:text-3xl font-black text-slate-800 leading-snug">
              {q.prompt}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {q.options.map((opt, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handlePick(idx)}
                className="py-4 px-4 rounded-2xl bg-sky-50 hover:bg-sky-100 border-2 border-sky-200 hover:border-sky-400 text-lg sm:text-xl font-black text-slate-800 transition active:scale-95 cursor-pointer"
              >
                {opt}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// ==========================================
// 2. MODE KARTU MEMORI (COCOKKAN KARTU)
// ==========================================
interface MemoryCard {
  uid: number
  pairId: string
  label: string
}

const MEMORY_PAIRS = [
  { pairId: 'apel', a: '🍎', b: 'Apel' },
  { pairId: 'lebah', a: '🐝', b: 'Lebah' },
  { pairId: 'gajah', a: '🐘', b: 'Gajah' },
  { pairId: 'math1', a: '2 + 3', b: '5' },
  { pairId: 'alif', a: 'ا', b: 'Alif' },
  { pairId: 'singa', a: '🦁', b: 'Singa' },
]

export const MemoryFlipGame: React.FC<{
  muted: boolean
  questions?: Question[]
  onBack: () => void
  onEarnStars: (stars: number) => void
}> = ({ muted, questions = [], onBack, onEarnStars }) => {
  const [seed, setSeed] = useState(0)
  const activePairs = useMemo(() => {
    const custom: { pairId: string; a: string; b: string }[] = []
    questions.forEach((q) => {
      if (q.matchPairs && q.matchPairs.length > 0) {
        q.matchPairs.forEach((mp, idx) => {
          if (mp.left && mp.right && mp.left !== mp.right) {
            custom.push({
              pairId: `q-${q.id}-${idx}`,
              a: mp.left,
              b: mp.right,
            })
          }
        })
      }
    })
    const merged = [...custom.sort(() => Math.random() - 0.5).slice(0, 6)]
    for (const def of MEMORY_PAIRS) {
      if (merged.length >= 6) break
      merged.push(def)
    }
    return merged
  }, [questions, seed])

  const cards: MemoryCard[] = useMemo(() => {
    const raw: MemoryCard[] = []
    let uid = 0
    activePairs.forEach((p) => {
      raw.push({ uid: uid++, pairId: p.pairId, label: p.a })
      raw.push({ uid: uid++, pairId: p.pairId, label: p.b })
    })
    return raw.sort(() => Math.random() - 0.5)
  }, [activePairs])

  const [flipped, setFlipped] = useState<number[]>([])
  const [matchedPairs, setMatchedPairs] = useState<string[]>([])
  const [moves, setMoves] = useState(0)
  const [locked, setLocked] = useState(false)

  const handleFlip = (card: MemoryCard) => {
    if (locked || flipped.includes(card.uid) || matchedPairs.includes(card.pairId)) return
    playClick(muted)
    const next = [...flipped, card.uid]
    setFlipped(next)

    if (next.length === 2) {
      setMoves((m) => m + 1)
      setLocked(true)
      const c1 = cards.find((c) => c.uid === next[0])!
      const c2 = cards.find((c) => c.uid === next[1])!
      if (c1.pairId === c2.pairId) {
        playCorrect(muted)
        const nextMatched = [...matchedPairs, c1.pairId]
        setMatchedPairs(nextMatched)
        setFlipped([])
        setLocked(false)
        if (nextMatched.length === activePairs.length) {
          playLevelUp(muted)
          onEarnStars(25)
          confetti({ particleCount: 110, spread: 85, origin: { y: 0.6 } })
        }
      } else {
        setTimeout(() => {
          setFlipped([])
          setLocked(false)
        }, 700)
      }
    }
  }

  const resetGame = () => {
    playClick(muted)
    setFlipped([])
    setMatchedPairs([])
    setMoves(0)
    setLocked(false)
    setSeed((s) => s + 1)
  }

  const allDone = matchedPairs.length === activePairs.length

  return (
    <div className="max-w-2xl mx-auto space-y-5 animate-pop">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 rounded-2xl bg-white border-2 border-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft size={16} />
          <span>Kembali</span>
        </button>
        <div className="px-4 py-1.5 rounded-2xl bg-purple-100 text-purple-800 font-black text-xs">
          🃏 Kartu Memori • {matchedPairs.length}/{activePairs.length} Cocok
        </div>
        <div className="px-3 py-1.5 rounded-2xl bg-white border border-slate-200 text-xs font-bold text-slate-600">
          Langkah: {moves}
        </div>
      </div>

      {allDone && (
        <div className="bg-emerald-50 border-2 border-emerald-300 rounded-3xl p-5 text-center space-y-3 animate-pop">
          <div className="text-3xl">🎉 Hebat! Semua Kartu Cocok! (+25 ⭐)</div>
          <button
            type="button"
            onClick={resetGame}
            className="px-5 py-2.5 rounded-2xl bg-emerald-600 text-white font-black text-xs cursor-pointer"
          >
            Main Ulang 🔄
          </button>
        </div>
      )}

      <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
        {cards.map((card) => {
          const isOpen = flipped.includes(card.uid) || matchedPairs.includes(card.pairId)
          const isMatched = matchedPairs.includes(card.pairId)
          return (
            <button
              key={card.uid}
              type="button"
              onClick={() => handleFlip(card)}
              className={`h-24 sm:h-28 rounded-2xl border-4 font-black text-lg sm:text-xl transition-all flex items-center justify-center p-2 cursor-pointer active:scale-95 ${
                isMatched
                  ? 'bg-emerald-100 border-emerald-400 text-emerald-900'
                  : isOpen
                    ? 'bg-white border-sky-400 text-slate-800 shadow-md'
                    : 'bg-gradient-to-br from-indigo-500 to-purple-600 border-indigo-300 text-white shadow-sm hover:scale-[1.02]'
              }`}
            >
              {isOpen ? card.label : '❓'}
            </button>
          )
        })}
      </div>
    </div>
  )
}

// ==========================================
// 3. MODE DUEL 2 PEMAIN (1 LAYAR BERDUA)
// ==========================================
export const Duel2PGame: React.FC<{
  muted: boolean
  questions?: Question[]
  onBack: () => void
  onEarnStars: (stars: number) => void
}> = ({ muted, questions = [], onBack, onEarnStars }) => {
  const [p1Score, setP1Score] = useState(0)
  const [p2Score, setP2Score] = useState(0)
  const [q, setQ] = useState<QuickQ>(() => pickArcadeQuestion(questions))
  const [winner, setWinner] = useState<1 | 2 | null>(null)
  const TARGET = 5

  const handleAnswer = (player: 1 | 2, idx: number) => {
    if (winner) return
    if (idx === q.correctIndex) {
      playCorrect(muted)
      if (player === 1) {
        const next = p1Score + 1
        setP1Score(next)
        if (next >= TARGET) {
          setWinner(1)
          playLevelUp(muted)
          onEarnStars(20)
          confetti({ particleCount: 120, spread: 90, origin: { y: 0.6 } })
          return
        }
      } else {
        const next = p2Score + 1
        setP2Score(next)
        if (next >= TARGET) {
          setWinner(2)
          playLevelUp(muted)
          onEarnStars(20)
          confetti({ particleCount: 120, spread: 90, origin: { y: 0.6 } })
          return
        }
      }
      setQ(pickArcadeQuestion(questions))
    } else {
      playWrong(muted)
    }
  }

  const resetDuel = () => {
    playClick(muted)
    setP1Score(0)
    setP2Score(0)
    setWinner(null)
    setQ(pickArcadeQuestion(questions))
  }

  return (
    <div className="max-w-3xl mx-auto space-y-5 animate-pop">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 rounded-2xl bg-white border-2 border-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft size={16} />
          <span>Kembali</span>
        </button>
        <div className="px-4 py-1.5 rounded-2xl bg-amber-100 text-amber-900 font-black text-xs flex items-center gap-1.5">
          <Users size={15} />
          <span>Duel 2 Pemain (Target {TARGET} Poin)</span>
        </div>
      </div>

      {winner ? (
        <div className="bg-white rounded-3xl border-4 border-amber-300 p-8 text-center space-y-4 shadow-lg">
          <Trophy size={48} className="mx-auto text-amber-500" />
          <h2 className="text-2xl font-black text-slate-800">
            Pemain {winner} Menang! 🎉 (+20 ⭐)
          </h2>
          <p className="text-sm text-slate-600">
            Skor Akhir: Pemain 1 ({p1Score}) vs Pemain 2 ({p2Score})
          </p>
          <button
            type="button"
            onClick={resetDuel}
            className="px-6 py-3 rounded-2xl bg-amber-400 hover:bg-amber-500 text-slate-900 font-black text-sm cursor-pointer"
          >
            Duel Lagi 🔥
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Soal Tengah */}
          <div className="bg-white rounded-3xl border-2 border-slate-200 p-5 text-center shadow-sm">
            <div className="text-xs font-bold text-slate-400 uppercase flex items-center justify-center gap-2">
              <span>Siapa Cepat Dia Dapat!</span>
              {q.subject && (
                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 normal-case">
                  {q.subject}
                </span>
              )}
            </div>
            <div className="text-xl sm:text-3xl font-black text-slate-800 mt-1.5 leading-snug">
              {q.emoji && <span className="mr-2">{q.emoji}</span>}
              {q.prompt}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Panel Pemain 1 */}
            <div className="bg-sky-50 rounded-3xl border-4 border-sky-300 p-5 space-y-3">
              <div className="flex items-center justify-between font-black text-sky-900">
                <span>👦 Pemain 1</span>
                <span className="px-3 py-1 rounded-full bg-sky-200 text-sm">{p1Score} / {TARGET}</span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {q.options.map((opt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleAnswer(1, idx)}
                    className="py-4 rounded-2xl bg-white hover:bg-sky-100 border-2 border-sky-200 text-xl font-black text-slate-800 active:scale-95 cursor-pointer"
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            {/* Panel Pemain 2 */}
            <div className="bg-orange-50 rounded-3xl border-4 border-orange-300 p-5 space-y-3">
              <div className="flex items-center justify-between font-black text-orange-900">
                <span>👧 Pemain 2</span>
                <span className="px-3 py-1 rounded-full bg-orange-200 text-sm">{p2Score} / {TARGET}</span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {q.options.map((opt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleAnswer(2, idx)}
                    className="py-4 rounded-2xl bg-white hover:bg-orange-100 border-2 border-orange-200 text-xl font-black text-slate-800 active:scale-95 cursor-pointer"
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

