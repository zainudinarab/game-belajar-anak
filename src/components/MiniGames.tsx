import React, { useMemo, useState } from 'react'
import { CheckCircle2, RotateCcw } from 'lucide-react'
import type { MatchPair } from '../data/questions'
import { playClick, playCorrect, playWrong } from '../utils/sound'

// 1. MINI-GAME KETUK BALON TERBANG
export const BalloonGame: React.FC<{
  options: string[]
  correctIndex: number
  answered: boolean
  selectedIdx: number | null
  eliminatedIndices?: number[]
  onPick: (idx: number) => void
}> = ({ options, correctIndex, answered, selectedIdx, eliminatedIndices = [], onPick }) => {
  const colors = [
    'from-rose-400 to-pink-600 border-rose-300',
    'from-sky-400 to-blue-600 border-sky-300',
    'from-amber-400 to-orange-500 border-amber-300',
    'from-emerald-400 to-teal-600 border-emerald-300',
  ]

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4">
      {options.map((opt, idx) => {
        const isPicked = selectedIdx === idx
        const isRight = idx === correctIndex
        const isEliminated = eliminatedIndices.includes(idx)
        const delayStyle = { animationDelay: `${idx * 0.25}s` }

        let extraClass = `bg-gradient-to-b ${colors[idx % colors.length]} text-white animate-float`
        if (isEliminated && !answered) {
          extraClass = 'bg-slate-100 border-slate-200 text-slate-300 opacity-35 scale-90'
        } else if (answered) {
          if (isRight) {
            extraClass = 'bg-gradient-to-b from-emerald-400 to-emerald-600 border-emerald-300 text-white scale-105 ring-4 ring-emerald-200'
          } else if (isPicked) {
            extraClass = 'bg-slate-200 border-slate-300 text-slate-400 opacity-60 animate-wiggle'
          } else {
            extraClass = 'bg-slate-100 border-slate-200 text-slate-400 opacity-50'
          }
        }

        return (
          <div key={idx} className="flex flex-col items-center">
            <button
              type="button"
              disabled={answered || isEliminated}
              onClick={() => onPick(idx)}
              style={delayStyle}
              className={`w-full min-h-[110px] rounded-full border-4 shadow-md flex items-center justify-center p-3 text-center font-black text-base sm:text-lg transition cursor-pointer active:scale-90 disabled:cursor-not-allowed ${extraClass}`}
            >
              <span>{opt}</span>
            </button>
            <div className="w-0.5 h-6 bg-slate-300/80" />
          </div>
        )
      })}
    </div>
  )
}

// 2. MINI-GAME SUSUN / URUTKAN
export const OrderGame: React.FC<{
  orderItems: string[]
  answered: boolean
  muted: boolean
  onComplete: (isSuccess: boolean) => void
}> = ({ orderItems, answered, muted, onComplete }) => {
  const shuffled = useMemo(() => {
    const arr = [...orderItems]
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[arr[i], arr[j]] = [arr[j], arr[i]]
    }
    if (arr.every((v, i) => v === orderItems[i]) && arr.length > 1) {
      ;[arr[0], arr[1]] = [arr[1], arr[0]]
    }
    return arr
  }, [orderItems])

  const [picked, setPicked] = useState<string[]>([])

  const handleTapItem = (item: string) => {
    if (answered || picked.includes(item)) return
    playClick(muted)
    const next = [...picked, item]
    setPicked(next)

    if (next.length === orderItems.length) {
      const ok = next.every((val, i) => val === orderItems[i])
      onComplete(ok)
    }
  }

  return (
    <div className="space-y-4">
      {/* Slot Jawaban Terurut */}
      <div className="p-4 rounded-2xl bg-sky-50 border-2 border-dashed border-sky-300 min-h-[68px] flex flex-wrap items-center justify-center gap-2">
        {picked.length === 0 ? (
          <span className="text-xs font-bold text-sky-500">
            Ketuk kartu di bawah sesuai urutan yang benar...
          </span>
        ) : (
          picked.map((item, i) => (
            <span
              key={i}
              className="px-3.5 py-2 rounded-xl bg-white border-2 border-sky-400 font-black text-sm text-slate-800 shadow-2xs animate-pop"
            >
              {i + 1}. {item}
            </span>
          ))
        )}
      </div>

      {/* Pilihan Acak */}
      <div className="flex flex-wrap items-center justify-center gap-3">
        {shuffled.map((item, idx) => {
          const used = picked.includes(item)
          return (
            <button
              key={idx}
              type="button"
              disabled={answered || used}
              onClick={() => handleTapItem(item)}
              className={`px-4 py-3 rounded-2xl border-2 font-black text-sm transition cursor-pointer active:scale-95 ${
                used
                  ? 'bg-slate-100 border-slate-200 text-slate-300 cursor-default'
                  : 'bg-amber-50 hover:bg-amber-100 border-amber-300 text-slate-800 shadow-xs'
              }`}
            >
              {item}
            </button>
          )
        })}
      </div>

      {!answered && picked.length > 0 && (
        <div className="text-center">
          <button
            type="button"
            onClick={() => setPicked([])}
            className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-slate-700 cursor-pointer"
          >
            <RotateCcw size={13} />
            <span>Ulangi Susunan</span>
          </button>
        </div>
      )}
    </div>
  )
}

// 3. MINI-GAME COCOKKAN PASANGAN
export const MatchGame: React.FC<{
  matchPairs: MatchPair[]
  answered: boolean
  muted: boolean
  onComplete: (isSuccess: boolean) => void
}> = ({ matchPairs, answered, muted, onComplete }) => {
  const rightOptions = useMemo(() => {
    const arr = matchPairs.map((p) => p.right)
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[arr[i], arr[j]] = [arr[j], arr[i]]
    }
    return arr
  }, [matchPairs])

  const [selectedLeft, setSelectedLeft] = useState<string | null>(null)
  const [matchedLefts, setMatchedLefts] = useState<string[]>([])
  const [wrongFlash, setWrongFlash] = useState(false)

  const handleRightTap = (rightVal: string) => {
    if (answered || !selectedLeft) return
    const pair = matchPairs.find((p) => p.left === selectedLeft)
    if (pair && pair.right === rightVal) {
      playCorrect(muted)
      const nextMatched = [...matchedLefts, selectedLeft]
      setMatchedLefts(nextMatched)
      setSelectedLeft(null)
      if (nextMatched.length === matchPairs.length) {
        onComplete(true)
      }
    } else {
      playWrong(muted)
      setWrongFlash(true)
      setTimeout(() => setWrongFlash(false), 350)
      setSelectedLeft(null)
    }
  }

  return (
    <div className={`grid grid-cols-2 gap-4 ${wrongFlash ? 'animate-wiggle' : ''}`}>
      {/* Kolom Kiri */}
      <div className="space-y-2.5">
        {matchPairs.map((p, idx) => {
          const isMatched = matchedLefts.includes(p.left)
          const isSelected = selectedLeft === p.left
          return (
            <button
              key={idx}
              type="button"
              disabled={answered || isMatched}
              onClick={() => {
                playClick(muted)
                setSelectedLeft(p.left)
              }}
              className={`w-full p-3.5 rounded-2xl border-2 font-black text-sm transition flex items-center justify-between cursor-pointer ${
                isMatched
                  ? 'bg-emerald-100 border-emerald-400 text-emerald-800'
                  : isSelected
                    ? 'bg-sky-100 border-sky-500 text-sky-900 scale-[1.02]'
                    : 'bg-slate-50 hover:bg-sky-50 border-slate-200 text-slate-800'
              }`}
            >
              <span>{p.left}</span>
              {isMatched && <CheckCircle2 size={18} className="text-emerald-600" />}
            </button>
          )
        })}
      </div>

      {/* Kolom Kanan */}
      <div className="space-y-2.5">
        {rightOptions.map((rVal, idx) => {
          const pairLeft = matchPairs.find((p) => p.right === rVal)?.left || ''
          const isMatched = matchedLefts.includes(pairLeft)
          return (
            <button
              key={idx}
              type="button"
              disabled={answered || isMatched || !selectedLeft}
              onClick={() => handleRightTap(rVal)}
              className={`w-full p-3.5 rounded-2xl border-2 font-black text-sm transition flex items-center justify-between cursor-pointer ${
                isMatched
                  ? 'bg-emerald-100 border-emerald-400 text-emerald-800'
                  : selectedLeft
                    ? 'bg-amber-50 hover:bg-amber-100 border-amber-300 text-slate-800'
                    : 'bg-slate-50 border-slate-200 text-slate-500'
              }`}
            >
              <span>{rVal}</span>
              {isMatched && <CheckCircle2 size={18} className="text-emerald-600" />}
            </button>
          )
        })}
      </div>
    </div>
  )
}

