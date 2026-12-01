import React, { useEffect, useMemo, useState } from 'react'
import confetti from 'canvas-confetti'
import { ArrowLeft, Heart, RotateCcw, Shield, Sparkles, Swords, Zap } from 'lucide-react'
import type { Question } from '../data/questions'
import { playClick, playCorrect, playLevelUp, playWrong } from '../utils/sound'
import { pickArcadeQuestion, type QuickQ } from './ArcadeModes'

// ==========================================
// 1. PERTARUNGAN BOSS HARTA KARUN
// ==========================================
const BOSS_LIST = [
  { name: 'Naga Angka', emoji: '🐉', theme: 'from-rose-600 via-red-600 to-orange-500' },
  { name: 'Robot Pintar', emoji: '🤖', theme: 'from-indigo-600 via-blue-600 to-cyan-500' },
  { name: 'Golem Batu', emoji: '🗿', theme: 'from-amber-600 via-orange-600 to-yellow-500' },
  { name: 'Phoenix Ilmu', emoji: '🦅', theme: 'from-purple-600 via-fuchsia-600 to-pink-500' },
]

export const BossBattleGame: React.FC<{
  muted: boolean
  petEmoji: string
  questions?: Question[]
  onBack: () => void
  onComplete: (stars: number, diamonds: number, correct: number, total: number) => void
}> = ({ muted, petEmoji, questions = [], onBack, onComplete }) => {
  const [bossIdx, setBossIdx] = useState(0)
  const [bossHp, setBossHp] = useState(100)
  const [playerHearts, setPlayerHearts] = useState(3)
  const [combo, setCombo] = useState(0)
  const [correct, setCorrect] = useState(0)
  const [total, setTotal] = useState(0)
  const [q, setQ] = useState<QuickQ>(() => pickArcadeQuestion(questions))
  const [combatLog, setCombatLog] = useState('Jawab benar untuk menyerang Boss!')
  const [bossHit, setBossHit] = useState(false)
  const [outcome, setOutcome] = useState<'win' | 'lose' | null>(null)

  const boss = BOSS_LIST[bossIdx % BOSS_LIST.length]

  const finishBattle = (status: 'win' | 'lose', nextCorrect: number, nextTotal: number) => {
    setOutcome(status)
    if (status === 'win') {
      playLevelUp(muted)
      confetti({ particleCount: 140, spread: 95, origin: { y: 0.55 } })
      onComplete(45, 5, nextCorrect, nextTotal)
    } else {
      playWrong(muted)
      const consolation = nextCorrect * 3
      if (consolation > 0) {
        onComplete(consolation, 1, nextCorrect, nextTotal)
      }
    }
  }

  const handleAttack = (idx: number) => {
    if (outcome) return
    const nextTotal = total + 1
    setTotal(nextTotal)

    if (idx === q.correctIndex) {
      playCorrect(muted)
      const nextCombo = combo + 1
      const isCrit = nextCombo >= 2
      const damage = isCrit ? 35 : 20
      const nextHp = Math.max(0, bossHp - damage)
      const nextCorrect = correct + 1
      setCombo(nextCombo)
      setCorrect(nextCorrect)
      setBossHp(nextHp)
      setBossHit(true)
      setTimeout(() => setBossHit(false), 380)
      setCombatLog(
        isCrit
          ? `🔥 CRITICAL COMBO ${nextCombo}x! Kamu memberi -${damage} HP ke ${boss.name}!`
          : `⚔️ Tepat! Serangan -${damage} HP mengenai ${boss.name}!`
      )

      if (nextHp <= 0) {
        finishBattle('win', nextCorrect, nextTotal)
        return
      }
    } else {
      playWrong(muted)
      const nextHearts = playerHearts - 1
      setCombo(0)
      setPlayerHearts(nextHearts)
      setCombatLog(`💥 Meleset! ${boss.name} menyerang balik! (-1 Perisai)`)
      if (nextHearts <= 0) {
        finishBattle('lose', correct, nextTotal)
        return
      }
    }
    setQ(pickArcadeQuestion(questions))
  }

  const handleRematch = (nextBoss = false) => {
    playClick(muted)
    if (nextBoss) setBossIdx((b) => b + 1)
    setBossHp(100)
    setPlayerHearts(3)
    setCombo(0)
    setCorrect(0)
    setTotal(0)
    setOutcome(null)
    setCombatLog('Jawab benar untuk menyerang Boss!')
    setQ(pickArcadeQuestion(questions))
  }

  return (
    <div className="max-w-2xl mx-auto space-y-5 animate-pop">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 rounded-2xl bg-white border-2 border-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft size={16} />
          <span>Kembali</span>
        </button>
        <div className="px-4 py-1.5 rounded-2xl bg-rose-100 text-rose-800 font-black text-xs flex items-center gap-1.5">
          <Swords size={15} />
          <span>Pertarungan Boss</span>
        </div>
        <div className="flex items-center gap-1 px-3 py-1.5 rounded-2xl bg-white border border-slate-200">
          {[1, 2, 3].map((h) => (
            <Heart
              key={h}
              size={16}
              className={h <= playerHearts ? 'fill-rose-500 text-rose-500' : 'text-slate-300'}
            />
          ))}
        </div>
      </div>

      {/* Arena Boss */}
      <div className={`rounded-3xl bg-gradient-to-br ${boss.theme} text-white p-5 shadow-lg space-y-4`}>
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-14 h-14 rounded-2xl bg-white/20 flex items-center justify-center text-4xl">
              {petEmoji}
            </div>
            <div>
              <div className="text-[11px] font-bold text-white/80">Pahlawan</div>
              <div className="font-black text-sm flex items-center gap-1.5">
                <Shield size={14} />
                <span>{playerHearts}/3 Perisai</span>
              </div>
              {combo >= 2 && (
                <div className="text-[11px] font-black text-amber-200">🔥 {combo}x Kombo!</div>
              )}
            </div>
          </div>

          <div className="text-right">
            <div className="text-[11px] font-bold text-white/80">Boss Penjaga</div>
            <div className="font-black text-base flex items-center justify-end gap-2">
              <span>{boss.name}</span>
              <span className={`text-4xl inline-block transition-transform ${bossHit ? 'scale-125 -rotate-12' : ''}`}>
                {boss.emoji}
              </span>
            </div>
          </div>
        </div>

        {/* HP Bar Boss */}
        <div className="space-y-1">
          <div className="flex justify-between text-xs font-black">
            <span>HP {boss.name}</span>
            <span>{bossHp} / 100</span>
          </div>
          <div className="w-full h-4 rounded-full bg-black/25 overflow-hidden border border-white/25">
            <div
              className="h-full bg-gradient-to-r from-amber-300 to-lime-300 transition-all duration-300"
              style={{ width: `${bossHp}%` }}
            />
          </div>
        </div>

        <div className="text-xs font-bold bg-black/20 rounded-2xl px-3.5 py-2 text-center">
          {combatLog}
        </div>
      </div>

      {outcome ? (
        <div className="bg-white rounded-3xl border-4 border-amber-300 p-7 text-center space-y-4 shadow-lg">
          <div className="text-6xl">{outcome === 'win' ? `🏆${boss.emoji}` : '🛡️💪'}</div>
          <h2 className="text-2xl font-black text-slate-800">
            {outcome === 'win'
              ? `${boss.name} Berhasil Dikalahkan!`
              : 'Perisaimu Habis! Ayo Coba Lagi!'}
          </h2>
          <p className="text-sm text-slate-600">
            {outcome === 'win' ? (
              <>
                Kamu menjawab benar <strong>{correct}</strong> dari <strong>{total}</strong> soal dan
                meraih <strong className="text-amber-600">+45 ⭐</strong> &amp;{' '}
                <strong className="text-cyan-600">+5 💎</strong>!
              </>
            ) : (
              <>
                Kamu menjawab benar <strong>{correct}</strong> soal. Jangan menyerah, ksatria sejati bangkit lagi!
              </>
            )}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => handleRematch(outcome === 'win')}
              className="px-6 py-3 rounded-2xl bg-amber-400 hover:bg-amber-500 text-slate-900 font-black text-sm flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw size={16} />
              <span>{outcome === 'win' ? 'Tantang Boss Berikutnya!' : 'Tantang Ulang'}</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-3xl border-2 border-slate-200 p-6 space-y-4 shadow-md">
          <div className="text-center space-y-1.5">
            {q.subject && (
              <span className="inline-block px-3 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[11px] font-black">
                {q.subject}
              </span>
            )}
            <div className="text-xl sm:text-2xl font-black text-slate-800">
              {q.emoji && <span className="mr-2">{q.emoji}</span>}
              {q.prompt}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {q.options.map((opt, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleAttack(idx)}
                className="p-4 rounded-2xl bg-slate-50 hover:bg-amber-50 border-2 border-slate-200 hover:border-amber-400 text-base font-black text-slate-800 transition active:scale-95 cursor-pointer"
              >
                ⚔️ {opt}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// ==========================================
// 2. HUJAN METEOR (TANGKAP JAWABAN JATUH)
// ==========================================
const METEOR_COLORS = [
  'from-rose-500 to-orange-500 border-amber-300',
  'from-sky-500 to-indigo-600 border-sky-300',
  'from-emerald-500 to-teal-600 border-emerald-300',
  'from-purple-500 to-fuchsia-600 border-purple-300',
]

export const MeteorCatchGame: React.FC<{
  muted: boolean
  questions?: Question[]
  onBack: () => void
  onComplete: (stars: number, diamonds: number, correct: number, total: number) => void
}> = ({ muted, questions = [], onBack, onComplete }) => {
  const TARGET_ROUNDS = 8
  const [round, setRound] = useState(1)
  const [score, setScore] = useState(0)
  const [hearts, setHearts] = useState(3)
  const [dropPct, setDropPct] = useState(4)
  const [q, setQ] = useState<QuickQ>(() => pickArcadeQuestion(questions))
  const [statusMsg, setStatusMsg] = useState('')
  const [finished, setFinished] = useState(false)

  const finishMeteor = (finalScore: number, roundsPlayed: number) => {
    setFinished(true)
    const earnedStars = finalScore * 6
    const earnedDiamonds = finalScore >= 6 ? 4 : finalScore > 0 ? 2 : 0
    if (finalScore > 0) {
      playLevelUp(muted)
      confetti({ particleCount: 110, spread: 85, origin: { y: 0.6 } })
    } else {
      playWrong(muted)
    }
    onComplete(earnedStars, earnedDiamonds, finalScore, roundsPlayed)
  }

  const nextWave = (nextScore: number, nextHearts: number, nextRound: number) => {
    if (nextHearts <= 0 || nextRound > TARGET_ROUNDS) {
      finishMeteor(nextScore, Math.min(TARGET_ROUNDS, round))
      return
    }
    setRound(nextRound)
    setDropPct(4)
    setQ(pickArcadeQuestion(questions))
  }

  useEffect(() => {
    if (finished) return
    const speed = 0.75 + Math.min(0.6, round * 0.06)
    const timer = setInterval(() => {
      setDropPct((prev) => {
        if (prev >= 84) {
          playWrong(muted)
          const nh = hearts - 1
          setHearts(nh)
          setStatusMsg('☄️ Meteor terlewat jatuh ke bumi! (-1 Nyawa)')
          if (nh <= 0 || round >= TARGET_ROUNDS) {
            finishMeteor(score, round)
          } else {
            setRound((r) => r + 1)
            setQ(pickArcadeQuestion(questions))
          }
          return 4
        }
        return prev + speed
      })
    }, 50)
    return () => clearInterval(timer)
  }, [finished, round, hearts, score])

  const handleCatch = (idx: number) => {
    if (finished) return
    if (idx === q.correctIndex) {
      playCorrect(muted)
      const ns = score + 1
      setScore(ns)
      setStatusMsg('🌟 Tepat sasaran! Meteor berhasil ditangkap!')
      nextWave(ns, hearts, round + 1)
    } else {
      playWrong(muted)
      const nh = hearts - 1
      setHearts(nh)
      setStatusMsg('💥 Salah tangkap meteor! (-1 Nyawa)')
      nextWave(score, nh, round + 1)
    }
  }

  const restartMeteor = () => {
    playClick(muted)
    setRound(1)
    setScore(0)
    setHearts(3)
    setDropPct(4)
    setStatusMsg('')
    setFinished(false)
    setQ(pickArcadeQuestion(questions))
  }

  return (
    <div className="max-w-3xl mx-auto space-y-4 animate-pop">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 rounded-2xl bg-white border-2 border-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft size={16} />
          <span>Kembali</span>
        </button>
        <div className="px-4 py-1.5 rounded-2xl bg-indigo-100 text-indigo-900 font-black text-xs flex items-center gap-1.5">
          <Zap size={14} />
          <span>Gelombang {Math.min(round, TARGET_ROUNDS)}/{TARGET_ROUNDS} &bull; Skor: {score}</span>
        </div>
        <div className="flex items-center gap-1 px-3 py-1.5 rounded-2xl bg-white border border-slate-200">
          {[1, 2, 3].map((h) => (
            <Heart
              key={h}
              size={16}
              className={h <= hearts ? 'fill-rose-500 text-rose-500' : 'text-slate-300'}
            />
          ))}
        </div>
      </div>

      {finished ? (
        <div className="bg-white rounded-3xl border-4 border-indigo-300 p-8 text-center space-y-4 shadow-lg">
          <div className="text-6xl">☄️🛸</div>
          <h2 className="text-2xl font-black text-slate-800">Misi Luar Angkasa Selesai!</h2>
          <p className="text-sm text-slate-600">
            Kamu menangkap <strong>{score} meteor jawaban</strong> dengan tepat dan mendapat{' '}
            <strong className="text-amber-600">+{score * 6} ⭐</strong>!
          </p>
          <button
            type="button"
            onClick={restartMeteor}
            className="px-6 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-sm inline-flex items-center gap-2 cursor-pointer"
          >
            <RotateCcw size={16} />
            <span>Terbang Lagi 🚀</span>
          </button>
        </div>
      ) : (
        <div className="rounded-3xl overflow-hidden border-4 border-indigo-900 bg-gradient-to-b from-slate-950 via-indigo-950 to-slate-900 text-white shadow-xl">
          {/* Kokpit Soal */}
          <div className="p-4 bg-white/10 border-b border-white/15 text-center space-y-1">
            <div className="text-[11px] font-extrabold text-amber-300 uppercase tracking-wider">
              Ketuk Meteor Jawaban Sebelum Jatuh! {q.subject ? `• ${q.subject}` : ''}
            </div>
            <div className="text-lg sm:text-2xl font-black">
              {q.emoji && <span className="mr-2">{q.emoji}</span>}
              {q.prompt}
            </div>
            {statusMsg && <div className="text-xs font-bold text-sky-200">{statusMsg}</div>}
          </div>

          {/* Area Meteor Jatuh */}
          <div className="relative h-72 sm:h-80 px-3 overflow-hidden">
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-6 bg-gradient-to-t from-rose-500/40 to-transparent border-t border-rose-400/40 flex items-center justify-center text-[10px] font-bold text-rose-200">
              ⚠️ ZONA BAHAYA ⚠️
            </div>

            <div
              className={`grid gap-2 sm:gap-3 h-full ${
                q.options.length <= 2 ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'
              }`}
            >
              {q.options.map((opt, idx) => (
                <div key={idx} className="relative h-full">
                  <button
                    type="button"
                    onClick={() => handleCatch(idx)}
                    style={{ top: `${Math.min(78, dropPct + (idx % 2) * 3)}%` }}
                    className={`absolute inset-x-0 px-2.5 py-3 rounded-2xl bg-gradient-to-br ${
                      METEOR_COLORS[idx % METEOR_COLORS.length]
                    } border-2 text-white font-black text-xs sm:text-sm shadow-lg cursor-pointer active:scale-90 transition-transform flex flex-col items-center gap-1`}
                  >
                    <span className="text-lg">☄️</span>
                    <span className="line-clamp-2 leading-tight">{opt}</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ==========================================
// 3. SUSUN KATA & EJA PINTAR (WORD SCRAMBLE)
// ==========================================
interface ScramblePuzzle {
  word: string
  clue: string
  emoji: string
  subject: string
}

const DEFAULT_SCRAMBLE_WORDS: ScramblePuzzle[] = [
  { word: 'KUCING', clue: 'Hewan peliharaan lucu yang suka mengeong', emoji: '🐱', subject: 'Bahasa Indonesia' },
  { word: 'PELANGI', clue: 'Lengkungan warna-warni di langit setelah hujan', emoji: '🌈', subject: 'Alam' },
  { word: 'MATAHARI', clue: 'Bintang besar yang menyinari bumi di siang hari', emoji: '☀️', subject: 'IPA' },
  { word: 'SCHOOL', clue: 'Bahasa Inggris dari "Sekolah"', emoji: '🏫', subject: 'Bahasa Inggris' },
  { word: 'APPLE', clue: 'Bahasa Inggris dari buah Apel', emoji: '🍎', subject: 'Bahasa Inggris' },
  { word: 'SHOLAT', clue: 'Ibadah wajib umat Islam 5 waktu sehari', emoji: '🕌', subject: 'PAI / Agama' },
  { word: 'PLANET', clue: 'Benda langit yang mengorbit matahari, contohnya Bumi', emoji: '🪐', subject: 'IPA' },
  { word: 'BINTANG', clue: 'Benda bercahaya di langit malam & hadiah kuis', emoji: '⭐', subject: 'Umum' },
]

function buildScrambleDeck(pool: Question[] = []): ScramblePuzzle[] {
  const fromBank: ScramblePuzzle[] = []
  pool.forEach((q) => {
    if (q.type === 'choice' || q.type === 'balloon') {
      const ans = (q.options?.[q.correctIndex] || '').trim()
      if (/^[A-Za-z]{3,9}$/.test(ans)) {
        fromBank.push({
          word: ans.toUpperCase(),
          clue: q.prompt,
          emoji: q.emoji || '🔤',
          subject: q.mataPelajaran || 'Bank Soal',
        })
      }
    }
  })
  const combined = [...fromBank.sort(() => Math.random() - 0.5)]
  for (const d of DEFAULT_SCRAMBLE_WORDS) {
    if (combined.length >= 6) break
    if (!combined.some((x) => x.word === d.word)) combined.push(d)
  }
  return combined.slice(0, 6)
}

export const WordScrambleGame: React.FC<{
  muted: boolean
  questions?: Question[]
  onBack: () => void
  onComplete: (stars: number, diamonds: number, correct: number, total: number) => void
}> = ({ muted, questions = [], onBack, onComplete }) => {
  const [seed, setSeed] = useState(0)
  const deck = useMemo(() => buildScrambleDeck(questions), [questions, seed])
  const [idx, setIdx] = useState(0)
  const [pickedIndices, setPickedIndices] = useState<number[]>([])
  const [correct, setCorrect] = useState(0)
  const [feedback, setFeedback] = useState<'ok' | 'wrong' | null>(null)
  const [done, setDone] = useState(false)

  const puzzle = deck[idx]
  const scrambledLetters = useMemo(() => {
    if (!puzzle) return []
    const arr = puzzle.word.split('')
    const sorted = [...arr].sort(() => Math.random() - 0.5)
    if (sorted.join('') === puzzle.word && arr.length > 1) {
      sorted.reverse()
    }
    return sorted
  }, [puzzle, seed])

  const builtWord = pickedIndices.map((i) => scrambledLetters[i]).join('')

  const handleTapLetter = (tileIdx: number) => {
    if (feedback || pickedIndices.includes(tileIdx) || !puzzle) return
    playClick(muted)
    const nextPicked = [...pickedIndices, tileIdx]
    setPickedIndices(nextPicked)

    if (nextPicked.length === puzzle.word.length) {
      const candidate = nextPicked.map((i) => scrambledLetters[i]).join('')
      const isRight = candidate === puzzle.word
      setFeedback(isRight ? 'ok' : 'wrong')
      if (isRight) {
        playCorrect(muted)
        setCorrect((c) => c + 1)
      } else {
        playWrong(muted)
      }
    }
  }

  const handleHintLetter = () => {
    if (feedback || !puzzle) return
    const nextPos = pickedIndices.length
    const neededChar = puzzle.word[nextPos]
    const tileIdx = scrambledLetters.findIndex(
      (ch, i) => ch === neededChar && !pickedIndices.includes(i)
    )
    if (tileIdx >= 0) {
      handleTapLetter(tileIdx)
    }
  }

  const handleNextWord = () => {
    playClick(muted)
    if (idx + 1 < deck.length) {
      setIdx((i) => i + 1)
      setPickedIndices([])
      setFeedback(null)
    } else {
      setDone(true)
      const earnedStars = correct * 5 + 5
      const earnedDiamonds = correct >= 4 ? 3 : 1
      playLevelUp(muted)
      confetti({ particleCount: 110, spread: 85, origin: { y: 0.6 } })
      onComplete(earnedStars, earnedDiamonds, correct, deck.length)
    }
  }

  const restartScramble = () => {
    playClick(muted)
    setSeed((s) => s + 1)
    setIdx(0)
    setPickedIndices([])
    setCorrect(0)
    setFeedback(null)
    setDone(false)
  }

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
        <div className="px-4 py-1.5 rounded-2xl bg-teal-100 text-teal-900 font-black text-xs">
          🔤 Susun Kata {Math.min(idx + 1, deck.length)}/{deck.length}
        </div>
        <div className="px-3 py-1.5 rounded-2xl bg-amber-100 text-amber-800 font-black text-xs">
          Benar: {correct}
        </div>
      </div>

      {done ? (
        <div className="bg-white rounded-3xl border-4 border-teal-300 p-8 text-center space-y-4 shadow-lg">
          <div className="text-6xl">🔤🏆</div>
          <h2 className="text-2xl font-black text-slate-800">Ahli Susun Kata!</h2>
          <p className="text-sm text-slate-600">
            Kamu menyusun <strong>{correct}</strong> dari <strong>{deck.length}</strong> kata
            dengan benar dan meraih <strong className="text-amber-600">+{correct * 5 + 5} ⭐</strong>!
          </p>
          <button
            type="button"
            onClick={restartScramble}
            className="px-6 py-3 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white font-black text-sm inline-flex items-center gap-2 cursor-pointer"
          >
            <RotateCcw size={16} />
            <span>Main Kata Baru 🔄</span>
          </button>
        </div>
      ) : puzzle ? (
        <div className="bg-white rounded-3xl border-2 border-teal-200 p-6 sm:p-8 text-center space-y-6 shadow-md">
          <div className="space-y-2">
            <span className="inline-block px-3 py-0.5 rounded-full bg-teal-100 text-teal-800 text-[11px] font-black">
              {puzzle.subject}
            </span>
            <div className="text-5xl">{puzzle.emoji}</div>
            <div className="text-base sm:text-lg font-black text-slate-800">{puzzle.clue}</div>
          </div>

          {/* Slot Jawaban */}
          <div className="flex flex-wrap justify-center gap-2">
            {puzzle.word.split('').map((_, slotIdx) => {
              const char = builtWord[slotIdx] || ''
              return (
                <div
                  key={slotIdx}
                  className={`w-11 h-12 sm:w-12 sm:h-14 rounded-2xl border-2 flex items-center justify-center font-black text-xl transition ${
                    feedback === 'ok'
                      ? 'bg-emerald-100 border-emerald-500 text-emerald-900'
                      : feedback === 'wrong'
                        ? 'bg-rose-100 border-rose-400 text-rose-900'
                        : char
                          ? 'bg-sky-50 border-sky-400 text-sky-900'
                          : 'bg-slate-50 border-dashed border-slate-300 text-slate-300'
                  }`}
                >
                  {char || '_'}
                </div>
              )
            })}
          </div>

          {/* Ubin Huruf Acak */}
          <div className="flex flex-wrap justify-center gap-2.5">
            {scrambledLetters.map((letter, tileIdx) => {
              const used = pickedIndices.includes(tileIdx)
              return (
                <button
                  key={tileIdx}
                  type="button"
                  disabled={used || feedback !== null}
                  onClick={() => handleTapLetter(tileIdx)}
                  className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl border-2 border-b-4 font-black text-xl transition cursor-pointer active:translate-y-0.5 ${
                    used
                      ? 'bg-slate-100 border-slate-200 text-slate-300'
                      : 'bg-amber-300 hover:bg-amber-400 border-amber-500 text-slate-900 shadow-xs'
                  }`}
                >
                  {letter}
                </button>
              )
            })}
          </div>

          {/* Aksi Bantu / Reset / Lanjut */}
          <div className="flex flex-wrap justify-center gap-2.5">
            {feedback === null ? (
              <>
                <button
                  type="button"
                  disabled={pickedIndices.length === 0}
                  onClick={() => setPickedIndices((prev) => prev.slice(0, -1))}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 font-bold text-xs cursor-pointer"
                >
                  ← Hapus 1 Huruf
                </button>
                <button
                  type="button"
                  onClick={handleHintLetter}
                  className="px-4 py-2 rounded-xl bg-purple-100 hover:bg-purple-200 text-purple-900 font-black text-xs flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles size={13} />
                  <span>Bantu Huruf Berikutnya</span>
                </button>
              </>
            ) : (
              <div className="space-y-3 w-full">
                <div
                  className={`text-sm font-black ${
                    feedback === 'ok' ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {feedback === 'ok'
                    ? `🎉 Benar! Katanya adalah "${puzzle.word}"!`
                    : `💡 Jawaban yang tepat adalah "${puzzle.word}".`}
                </div>
                <button
                  type="button"
                  onClick={handleNextWord}
                  className="px-6 py-3 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white font-black text-sm cursor-pointer"
                >
                  {idx + 1 < deck.length ? 'Kata Berikutnya →' : 'Lihat Hasil 🏆'}
                </button>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  )
}

