import React, { useEffect, useMemo, useState } from 'react'
import confetti from 'canvas-confetti'
import {
  Star,
  Volume2,
  VolumeX,
  ArrowLeft,
  Plus,
  Trash2,
  Settings,
  CheckCircle2,
  XCircle,
  Flame,
  Gift,
  RotateCcw,
  Gem,
  LogIn,
  LogOut,
  UserCircle2,
  Crown,
  ShieldAlert,
  Upload,
  Download,
  Wand2,
} from 'lucide-react'
import {
  DEFAULT_QUESTIONS,
  KELAS_BY_JENJANG,
  MAPEL_OPTIONS,
  mergeWorldCatalog,
  PETS,
  STICKERS,
  WORLDS,
  type JenjangSekolah,
  type ModeTema,
  type Question,
  type QuestionType,
  type WorldId,
} from './data/questions'
import { BalloonGame, MatchGame, OrderGame } from './components/MiniGames'
import { TreasureMap } from './components/TreasureMap'
import { Duel2PGame, MemoryFlipGame, TimeAttackGame } from './components/ArcadeModes'
import { BossBattleGame, MeteorCatchGame, WordScrambleGame } from './components/ActionGames'
import {
  SpinWheelModal,
  loadDailyQuestState,
  saveDailyQuestState,
  type DailyQuestState,
  type QuestDefinition,
  type SpinReward,
} from './components/QuestSpinBadges'
import { KingdomThrone } from './components/KingdomThrone'
import { SuperAdminPanel } from './components/SuperAdminPanel'
import { ChildHomeHub, getQuestionSubject } from './components/ChildHomeHub'
import { QuestionImportModal, exportQuestionsToJson } from './components/QuestionImportModal'
import { PromptGeneratorModal } from './components/PromptGeneratorModal'
import {
  gameApi,
  getToken,
  mapApiQuestion,
  setToken,
  type ApiUser,
  type MasterMapel,
  type MasterWorld,
} from './api/client'
import {
  playClick,
  playCorrect,
  playLevelUp,
  playWrong,
  speakText,
} from './utils/sound'

const STORAGE_PROGRESS = 'petualangan_pintar_progress_v2'
const STORAGE_QUESTIONS = 'petualangan_pintar_questions_v3'

interface RewardLog {
  id: string
  date: string
  diamonds: number
  amountRp: number
  status?: 'PENDING' | 'APPROVED' | 'REJECTED'
  note: string
}

interface PlayerProgress {
  stars: number
  diamonds: number
  diamondRateRp: number
  rewardHistory: RewardLog[]
  bestStreak: number
  completedLevels: string[] // format: `${worldId}-${level}`
  levelStars: Record<string, number> // format: { [`${worldId}-${level}`]: 1..3 }
  claimedChests: string[] // format: worldId
  unlockedStickers: string[]
  activeAvatar: string
  petId: string
  petXp: number
}

const DEFAULT_PROGRESS: PlayerProgress = {
  stars: 20, // Bonus awal agar anak bisa langsung coba beri makan pet!
  diamonds: 0,
  diamondRateRp: 500, // Default: 1 Berlian = Rp 500 (bisa diubah orang tua)
  rewardHistory: [],
  bestStreak: 0,
  completedLevels: [],
  levelStars: {},
  claimedChests: [],
  unlockedStickers: [],
  activeAvatar: '🦊',
  petId: 'cat',
  petXp: 0,
}

function calcIslandStars(correct: number, total: number): number {
  if (total <= 0 || correct <= 0) return 0
  if (correct >= total) return 3
  return 2
}

const MAX_QUESTIONS_PER_ROUND = 10

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
      ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

function shuffleQuestionOptions(q: Question): Question {
  const qType = q.type || 'choice'
  if ((qType !== 'choice' && qType !== 'balloon' && qType !== 'multi') || q.options.length < 2) {
    return q
  }
  const indexed = q.options.map((text, idx) => ({ text, origIdx: idx }))
  const shuffled = shuffleArray(indexed)
  const nextOptions = shuffled.map((item) => item.text)
  const nextCorrectIndex = shuffled.findIndex((item) => item.origIdx === q.correctIndex)
  const nextCorrectIndices = q.correctIndices
    ? q.correctIndices
      .map((orig) => shuffled.findIndex((item) => item.origIdx === orig))
      .filter((idx) => idx >= 0)
    : undefined
  return {
    ...q,
    options: nextOptions,
    correctIndex: nextCorrectIndex >= 0 ? nextCorrectIndex : 0,
    correctIndices: nextCorrectIndices,
  }
}

type ScreenMode =
  | 'home'
  | 'map'
  | 'play'
  | 'stickers'
  | 'rewards'
  | 'throne'
  | 'manage'
  | 'admin'
  | 'timeattack'
  | 'memory'
  | 'duel'
  | 'boss'
  | 'meteor'
  | 'scramble'

export function App() {
  const [screen, setScreen] = useState<ScreenMode>('home')
  const [muted, setMuted] = useState(false)
  const [authUser, setAuthUser] = useState<ApiUser | null>(null)
  const isSuperAdmin = authUser?.role === 'SUPERADMIN'
  const isRaja = authUser?.role === 'ORANG_TUA' || authUser?.role === 'GURU'
  const canManage = isRaja || isSuperAdmin
  const isAnak = authUser?.role === 'ANAK'
  const [authModalOpen, setAuthModalOpen] = useState(false)
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')
  const [authForm, setAuthForm] = useState({ username: '', nama_lengkap: '', password: '', role: 'ANAK' })
  const [authError, setAuthError] = useState('')
  const [authLoading, setAuthLoading] = useState(false)
  const [importModalOpen, setImportModalOpen] = useState(false)
  const [promptModalOpen, setPromptModalOpen] = useState(false)
  const [throneTab, setThroneTab] = useState<'approvals' | 'rapor' | 'children' | 'banksoal' | 'kurikulum'>('approvals')

  const [progress, setProgress] = useState<PlayerProgress>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_PROGRESS)
      return saved ? { ...DEFAULT_PROGRESS, ...JSON.parse(saved) } : DEFAULT_PROGRESS
    } catch {
      return DEFAULT_PROGRESS
    }
  })

  const [questions, setQuestions] = useState<Question[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_QUESTIONS)
      return saved ? JSON.parse(saved) : DEFAULT_QUESTIONS
    } catch {
      return DEFAULT_QUESTIONS
    }
  })

  useEffect(() => {
    localStorage.setItem(STORAGE_PROGRESS, JSON.stringify(progress))
    if (authUser && getToken()) {
      const t = setTimeout(() => {
        gameApi
          .saveProgress({
            stars: progress.stars,
            diamonds: progress.diamonds,
            diamond_rate_rp: progress.diamondRateRp,
            best_streak: progress.bestStreak,
            active_avatar: progress.activeAvatar,
            pet_id: progress.petId,
            pet_xp: progress.petXp,
            completed_levels: JSON.stringify(progress.completedLevels),
            level_stars: JSON.stringify(progress.levelStars),
            claimed_chests: JSON.stringify(progress.claimedChests),
            unlocked_stickers: JSON.stringify(progress.unlockedStickers),
          })
          .catch(() => { })
      }, 450)
      return () => clearTimeout(t)
    }
  }, [progress, authUser])

  useEffect(() => {
    localStorage.setItem(STORAGE_QUESTIONS, JSON.stringify(questions))
  }, [questions])

  const applyUserFromServer = (u: ApiUser, rewards?: RewardLog[]) => {
    setAuthUser(u)
    if (u.role === 'SUPERADMIN') {
      setScreen('admin')
    } else if (u.role === 'ORANG_TUA' || u.role === 'GURU') {
      setScreen('throne')
    } else {
      setScreen((prev) =>
        prev === 'throne' || prev === 'manage' || prev === 'admin' ? 'home' : prev
      )
    }
    const parseArr = (s: string) => {
      try {
        const v = JSON.parse(s || '[]')
        return Array.isArray(v) ? v : []
      } catch {
        return []
      }
    }
    const parseObj = (s?: string): Record<string, number> => {
      try {
        const v = JSON.parse(s || '{}')
        return v && typeof v === 'object' && !Array.isArray(v) ? v : {}
      } catch {
        return {}
      }
    }
    setProgress((prev) => ({
      ...prev,
      stars: u.stars,
      diamonds: u.diamonds,
      diamondRateRp: u.diamond_rate_rp || 500,
      bestStreak: u.best_streak,
      activeAvatar: u.active_avatar || '🦊',
      petId: u.pet_id || 'cat',
      petXp: u.pet_xp,
      completedLevels: parseArr(u.completed_levels),
      levelStars: parseObj(u.level_stars),
      claimedChests: parseArr(u.claimed_chests),
      unlockedStickers: parseArr(u.unlocked_stickers),
      rewardHistory: rewards ?? prev.rewardHistory,
    }))
  }

  useEffect(() => {
    gameApi
      .getQuestions()
      .then((list) => {
        if (Array.isArray(list)) {
          setQuestions(list.map(mapApiQuestion))
        }
      })
      .catch(() => { })

    gameApi
      .getCurriculum()
      .then((curr) => {
        if (Array.isArray(curr?.mapel)) {
          setMasterMapel(curr.mapel)
        }
        if (Array.isArray(curr?.worlds)) {
          setMasterWorlds(curr.worlds)
        }
      })
      .catch(() => { })

    if (getToken()) {
      Promise.all([gameApi.me(), gameApi.getRewards().catch(() => [])])
        .then(([u, rews]) => {
          const mappedRews: RewardLog[] = rews.map((r) => ({
            id: String(r.id),
            date: new Date(r.created_at).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }),
            diamonds: r.diamonds,
            amountRp: r.amount_rp,
            status: r.status,
            note: r.note,
          }))
          applyUserFromServer(u, mappedRews)
        })
        .catch(() => {
          setToken(null)
        })
    }
  }, [])

  // Virtual Pet derived state
  const activePet = PETS.find((p) => p.id === progress.petId) || PETS[0]
  const activePetStage = [...activePet.stages]
    .reverse()
    .find((s) => progress.petXp >= s.minXp) || activePet.stages[0]
  const nextPetStage = activePet.stages.find((s) => s.minXp > progress.petXp) || null
  const [petBounce, setPetBounce] = useState(false)

  // Active Game State
  const [masterMapel, setMasterMapel] = useState<MasterMapel[]>([])
  const [masterWorlds, setMasterWorlds] = useState<MasterWorld[]>([])
  const [selectedMapel, setSelectedMapel] = useState<string>('ALL')
  const [activeWorld, setActiveWorld] = useState<WorldId>('berhitung')
  const [activeLevel, setActiveLevel] = useState<number>(1)
  const [playContext, setPlayContext] = useState<{
    mode: 'level' | 'quick'
    title: string
    emoji: string
    quickGameType: QuestionType | 'ALL'
  }>({ mode: 'level', title: '', emoji: '🎯', quickGameType: 'ALL' })
  const [qIndex, setQIndex] = useState(0)
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null)
  const [multiSelected, setMultiSelected] = useState<number[]>([])
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null)
  const [streak, setStreak] = useState(0)
  const [sessionStars, setSessionStars] = useState(0)
  const [sessionDiamonds, setSessionDiamonds] = useState(0)
  const [sessionCorrect, setSessionCorrect] = useState(0)
  const [levelDone, setLevelDone] = useState(false)
  const [redeemDiamonds, setRedeemDiamonds] = useState('')
  const [redeemNote, setRedeemNote] = useState('')

  // Misi Harian, Roda Keberuntungan & Power-Up
  const [dailyState, setDailyState] = useState<DailyQuestState>(() => loadDailyQuestState())
  const [spinModalOpen, setSpinModalOpen] = useState(false)
  const [eliminatedIndices, setEliminatedIndices] = useState<number[]>([])
  const [petHintText, setPetHintText] = useState('')
  const [shieldActive, setShieldActive] = useState(false)

  useEffect(() => {
    setDailyState(loadDailyQuestState(authUser?.id))
  }, [authUser?.id])

  const updateDailyState = (updater: (prev: DailyQuestState) => DailyQuestState) => {
    setDailyState((prev) => {
      const next = updater(prev)
      saveDailyQuestState(next, authUser?.id)
      return next
    })
  }

  // Form Tambah Soal (Mode Orang Tua / Guru)
  const [newQ, setNewQ] = useState({
    worldId: 'berhitung' as WorldId,
    level: 1,
    emoji: '🎯',
    prompt: '',
    type: 'choice' as QuestionType,
    // Pilihan Ganda / Balloon / Multi / TrueFalse
    opt0: '',
    opt1: '',
    opt2: '',
    opt3: '',
    correctIndex: 0,
    correctIndices: [] as number[], // untuk multi
    // Order
    orderItems: ['', '', '', ''],
    // Match
    matchPairs: [
      { left: '', right: '' },
      { left: '', right: '' },
      { left: '', right: '' },
    ],
    // Metadata
    modeTema: 'BEBAS' as ModeTema,
    jenjang: 'UMUM' as JenjangSekolah,
    kelas: 'SEMUA',
    mataPelajaran: 'Umum',
    explanation: '',
  })

  // Filter Bank Soal secara ketat sesuai aturan Raja (jika login sebagai ANAK)
  const visibleQuestions = useMemo(() => {
    if (!authUser || authUser.role !== 'ANAK') return questions
    const mode = authUser.target_mode || 'BEBAS'
    const jenjang = authUser.jenjang || 'UMUM'
    const kelas = (authUser.kelas || 'SEMUA').trim()
    const mapel = (authUser.mata_pelajaran_fokus || '').trim()

    return questions.filter((q) => {
      if ((q.modeTema || 'BEBAS') !== mode) return false
      if (mode === 'FORMAL') {
        if (jenjang !== 'UMUM' && (q.jenjang || 'UMUM') !== jenjang) return false
        if (kelas !== '' && kelas !== 'SEMUA' && (q.kelas || 'SEMUA') !== kelas) {
          return false
        }
      }
      if (mapel && (q.mataPelajaran || '') !== mapel) return false
      return true
    })
  }, [questions, authUser])

  const mapelFilteredQuestions = useMemo(() => {
    if (selectedMapel === 'ALL') return visibleQuestions
    return visibleQuestions.filter((q) => getQuestionSubject(q) === selectedMapel)
  }, [visibleQuestions, selectedMapel])

  const worldCatalog = useMemo(() => {
    const mapped = masterWorlds.map((w) => ({
      id: w.id,
      title: w.title,
      subtitle: w.subtitle,
      emoji: w.emoji,
      gradient: w.gradient,
      badgeBg: w.badge_bg,
    }))
    return mergeWorldCatalog(mapped, questions)
  }, [masterWorlds, questions])

  const [levelQuestions, setLevelQuestions] = useState<Question[]>([])

  const currentQ = levelQuestions[qIndex] || null
  const activeWorldInfo =
    worldCatalog.find((w) => w.id === activeWorld) || worldCatalog[0] || WORLDS[0]

  const resetPowerUps = () => {
    setEliminatedIndices([])
    setPetHintText('')
    setShieldActive(false)
  }

  const launchRound = (pool: Question[]) => {
    const randomized = shuffleArray(pool)
      .slice(0, MAX_QUESTIONS_PER_ROUND)
      .map(shuffleQuestionOptions)
    setLevelQuestions(randomized)
    setQIndex(0)
    setSelectedIdx(null)
    setMultiSelected([])
    setIsCorrect(null)
    setStreak(0)
    setSessionStars(0)
    setSessionDiamonds(0)
    setSessionCorrect(0)
    setLevelDone(false)
    resetPowerUps()
    setScreen('play')
  }

  const startLevel = (worldId: WorldId, level: number) => {
    playClick(muted)
    const mapelPool = mapelFilteredQuestions.filter(
      (q) => q.worldId === worldId && q.level === level
    )
    const pool =
      mapelPool.length > 0
        ? mapelPool
        : visibleQuestions.filter((q) => q.worldId === worldId && q.level === level)
    const worldInfo = worldCatalog.find((w) => w.id === worldId)
    setActiveWorld(worldId)
    setActiveLevel(level)
    setPlayContext({
      mode: 'level',
      title: `${worldInfo?.title || worldId} • Level ${level}`,
      emoji: worldInfo?.emoji || '🗺️',
      quickGameType: 'ALL',
    })
    launchRound(pool)
  }

  const startQuickPlay = (gameType: QuestionType | 'ALL', title: string, emoji: string) => {
    playClick(muted)
    const pool =
      gameType === 'ALL'
        ? mapelFilteredQuestions
        : mapelFilteredQuestions.filter((q) => (q.type || 'choice') === gameType)
    if (pool.length === 0) return
    setPlayContext({
      mode: 'quick',
      title,
      emoji,
      quickGameType: gameType,
    })
    launchRound(pool)
  }

  const recordResult = (right: boolean, pickedIndex = 0) => {
    setSelectedIdx(pickedIndex)
    setIsCorrect(right)

    if (right) {
      playCorrect(muted)
      const nextStreak = streak + 1
      const earned = nextStreak >= 3 ? 15 : 10
      const earnedDiamonds = nextStreak >= 3 ? 2 : 1
      setStreak(nextStreak)
      setSessionStars((s) => s + earned)
      setSessionDiamonds((d) => d + earnedDiamonds)
      setSessionCorrect((c) => c + 1)
      setProgress((prev) => ({
        ...prev,
        stars: prev.stars + earned,
        diamonds: prev.diamonds + earnedDiamonds,
        bestStreak: Math.max(prev.bestStreak, nextStreak),
      }))
      updateDailyState((prev) => ({ ...prev, correctToday: prev.correctToday + 1 }))
      confetti({
        particleCount: nextStreak >= 3 ? 80 : 45,
        spread: 65,
        origin: { y: 0.7 },
      })
    } else {
      playWrong(muted)
      if (!shieldActive) {
        setStreak(0)
      }
    }
  }

  const useFiftyFifty = () => {
    if (!currentQ || selectedIdx !== null || eliminatedIndices.length > 0 || progress.stars < 5) {
      return
    }
    const wrongIndices = currentQ.options
      .map((_, i) => i)
      .filter((i) => i !== currentQ.correctIndex)
    if (wrongIndices.length < 2) return
    playClick(muted)
    const toRemove = shuffleArray(wrongIndices).slice(0, Math.min(2, wrongIndices.length - 1))
    setEliminatedIndices(toRemove)
    setProgress((prev) => ({ ...prev, stars: Math.max(0, prev.stars - 5) }))
  }

  const usePetHint = () => {
    if (!currentQ || selectedIdx !== null || petHintText || progress.stars < 3) return
    playClick(muted)
    const hintSource = currentQ.explanation?.trim()
      ? currentQ.explanation.trim()
      : `Perhatikan mata pelajaran ${getQuestionSubject(currentQ)} dan kata kunci di pertanyaan ya!`
    setPetHintText(hintSource)
    setProgress((prev) => ({ ...prev, stars: Math.max(0, prev.stars - 3) }))
  }

  const useStreakShield = () => {
    if (selectedIdx !== null || shieldActive || progress.stars < 8) return
    playClick(muted)
    setShieldActive(true)
    setProgress((prev) => ({ ...prev, stars: Math.max(0, prev.stars - 8) }))
  }

  const handleClaimQuest = (quest: QuestDefinition) => {
    if (dailyState.claimedIds.includes(quest.id)) return
    playLevelUp(muted)
    confetti({ particleCount: 70, spread: 70, origin: { y: 0.6 } })
    setProgress((prev) => ({ ...prev, stars: prev.stars + quest.rewardStars }))
    updateDailyState((prev) => ({
      ...prev,
      claimedIds: [...prev.claimedIds, quest.id],
      spinTickets: prev.spinTickets + 1,
    }))
  }

  const handleWinSpinReward = (reward: SpinReward): string => {
    updateDailyState((prev) => ({ ...prev, spinTickets: Math.max(0, prev.spinTickets - 1) }))
    if (reward.type === 'stars') {
      setProgress((prev) => ({ ...prev, stars: prev.stars + reward.amount }))
      return `🎉 Selamat! Kamu mendapat ${reward.label}!`
    }
    if (reward.type === 'diamonds') {
      setProgress((prev) => ({ ...prev, diamonds: prev.diamonds + reward.amount }))
      return `💎 Hore! Kamu mendapat ${reward.label}!`
    }
    if (reward.type === 'petxp') {
      setProgress((prev) => ({ ...prev, petXp: prev.petXp + reward.amount }))
      return `🐾 Pet kamu makin kuat! (${reward.label})`
    }
    const locked = STICKERS.filter((s) => !progress.unlockedStickers.includes(s.id))
    if (locked.length > 0) {
      const picked = locked[Math.floor(Math.random() * locked.length)]
      setProgress((prev) => ({
        ...prev,
        unlockedStickers: [...prev.unlockedStickers, picked.id],
      }))
      return `🎁 Stiker Baru Terbuka: ${picked.emoji} ${picked.name}!`
    }
    setProgress((prev) => ({ ...prev, stars: prev.stars + 30 }))
    return '🎁 Semua stiker sudah lengkap — kamu mendapat +30 Bintang ⭐!'
  }

  const handleAnswerChoice = (idx: number) => {
    if (selectedIdx !== null || !currentQ) return
    recordResult(idx === currentQ.correctIndex, idx)
  }

  const handleNextQuestion = () => {
    playClick(muted)
    if (qIndex + 1 < levelQuestions.length) {
      setQIndex((i) => i + 1)
      setSelectedIdx(null)
      setMultiSelected([])
      setIsCorrect(null)
      resetPowerUps()
    } else {
      resetPowerUps()
      updateDailyState((prev) => ({ ...prev, roundsPlayed: prev.roundsPlayed + 1 }))
      const earnedIslandStars = calcIslandStars(sessionCorrect, levelQuestions.length)
      if (earnedIslandStars > 0) {
        playLevelUp(muted)
        confetti({ particleCount: 120, spread: 90, origin: { y: 0.6 } })
      } else {
        playWrong(muted)
      }
      if (playContext.mode === 'level' && earnedIslandStars > 0) {
        const key = `${activeWorld}-${activeLevel}`
        setProgress((prev) => ({
          ...prev,
          completedLevels: prev.completedLevels.includes(key)
            ? prev.completedLevels
            : [...prev.completedLevels, key],
          levelStars: {
            ...prev.levelStars,
            [key]: Math.max(prev.levelStars[key] || 0, earnedIslandStars),
          },
        }))
      }
      if (authUser && getToken()) {
        const subjectSet = new Set(levelQuestions.map((q) => getQuestionSubject(q)))
        const mapelName =
          selectedMapel !== 'ALL'
            ? selectedMapel
            : subjectSet.size === 1
              ? Array.from(subjectSet)[0]
              : activeWorldInfo?.title || 'Campuran'
        gameApi
          .recordStudyLog({
            mode: playContext.mode,
            world_id: playContext.mode === 'level' ? activeWorld : playContext.quickGameType,
            mata_pelajaran: mapelName,
            level: playContext.mode === 'level' ? activeLevel : 1,
            total_questions: levelQuestions.length,
            correct_count: sessionCorrect,
            island_stars: playContext.mode === 'level' ? earnedIslandStars : 0,
            stars_earned: sessionStars,
            diamonds_earned: sessionDiamonds,
          })
          .catch(() => {})
      }
      setLevelDone(true)
    }
  }

  const awardArcadeStars = (
    arcadeMode: 'timeattack' | 'memory' | 'duel' | 'boss' | 'meteor' | 'scramble',
    starsEarned: number,
    diamondsEarned: number,
    correctCount = 0,
    totalCount = 0
  ) => {
    setProgress((prev) => ({
      ...prev,
      stars: prev.stars + starsEarned,
      diamonds: prev.diamonds + diamondsEarned,
    }))
    updateDailyState((prev) => ({
      ...prev,
      arcadePlayed: prev.arcadePlayed + 1,
      correctToday: prev.correctToday + correctCount,
    }))
    if (authUser && getToken()) {
      gameApi
        .recordStudyLog({
          mode: arcadeMode,
          world_id: arcadeMode,
          mata_pelajaran: selectedMapel !== 'ALL' ? selectedMapel : 'Mode Arkade',
          level: 1,
          total_questions: totalCount,
          correct_count: correctCount,
          island_stars: 0,
          stars_earned: starsEarned,
          diamonds_earned: diamondsEarned,
        })
        .catch(() => {})
    }
  }

  const handleFeedPet = () => {
    if (progress.stars < 10) {
      playWrong(muted)
      return
    }
    const prevStageName = activePetStage.name
    const nextXp = progress.petXp + 10
    const nextStage = [...activePet.stages].reverse().find((s) => nextXp >= s.minXp)
    const evolved = nextStage && nextStage.name !== prevStageName

    if (evolved) {
      playLevelUp(muted)
      confetti({ particleCount: 100, spread: 80, origin: { y: 0.5 } })
    } else {
      playCorrect(muted)
      confetti({ particleCount: 25, spread: 50, origin: { y: 0.5 } })
    }

    setPetBounce(true)
    setTimeout(() => setPetBounce(false), 600)
    setProgress((prev) => ({
      ...prev,
      stars: prev.stars - 10,
      petXp: nextXp,
    }))
  }

  const handleClaimChest = (worldId: WorldId) => {
    if (progress.claimedChests.includes(worldId)) return
    playLevelUp(muted)
    confetti({ particleCount: 150, spread: 100, origin: { y: 0.6 } })
    setProgress((prev) => ({
      ...prev,
      stars: prev.stars + 50,
      diamonds: prev.diamonds + 10,
      claimedChests: [...prev.claimedChests, worldId],
    }))
  }

  const handleRedeemDiamonds = async (e: React.FormEvent) => {
    e.preventDefault()
    const qty = Number(redeemDiamonds)
    if (!qty || qty <= 0 || qty > progress.diamonds) {
      playWrong(muted)
      return
    }
    if (!confirm(`Konfirmasi Orang Tua: Tukar ${qty} 💎 menjadi hadiah Rp ${(qty * progress.diamondRateRp).toLocaleString('id-ID')}?`)) {
      return
    }
    const noteText = redeemNote.trim() || 'Pengajuan tukar berlian ke Raja'
    if (authUser && getToken()) {
      try {
        const saved = await gameApi.requestDiamonds(qty, noteText)
        const log: RewardLog = {
          id: String(saved.id),
          date: new Date(saved.created_at).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }),
          diamonds: saved.diamonds,
          amountRp: saved.amount_rp,
          status: saved.status,
          note: saved.note,
        }
        playLevelUp(muted)
        confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } })
        setProgress((prev) => ({
          ...prev,
          diamonds: prev.diamonds - qty,
          rewardHistory: [log, ...prev.rewardHistory],
        }))
        setRedeemDiamonds('')
        setRedeemNote('')
        return
      } catch (err: any) {
        alert(err?.message || 'Gagal mengajukan penukaran ke Raja')
        return
      }
    }

    playLevelUp(muted)
    confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } })
    const log: RewardLog = {
      id: `rew-${Date.now()}`,
      date: new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }),
      diamonds: qty,
      amountRp: qty * progress.diamondRateRp,
      note: noteText,
    }
    setProgress((prev) => ({
      ...prev,
      diamonds: prev.diamonds - qty,
      rewardHistory: [log, ...prev.rewardHistory],
    }))
    setRedeemDiamonds('')
    setRedeemNote('')
  }

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setAuthError('')
    setAuthLoading(true)
    try {
      const res =
        authMode === 'login'
          ? await gameApi.login(authForm.username, authForm.password)
          : await gameApi.register(authForm.username, authForm.nama_lengkap, authForm.password, authForm.role)
      setToken(res.token)
      const rews = await gameApi.getRewards().catch(() => [])
      const mappedRews: RewardLog[] = rews.map((r) => ({
        id: String(r.id),
        date: new Date(r.created_at).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }),
        diamonds: r.diamonds,
        amountRp: r.amount_rp,
        status: r.status,
        note: r.note,
      }))
      applyUserFromServer(res.user, mappedRews)
      setAuthModalOpen(false)
      playLevelUp(muted)
    } catch (err: any) {
      setAuthError(err?.message || 'Gagal login/daftar')
    } finally {
      setAuthLoading(false)
    }
  }

  const handleQuickLogin = async (username: string, password: string) => {
    setAuthError('')
    setAuthLoading(true)
    try {
      const res = await gameApi.login(username, password)
      setToken(res.token)
      const rews = await gameApi.getRewards().catch(() => [])
      const mappedRews: RewardLog[] = rews.map((r) => ({
        id: String(r.id),
        date: new Date(r.created_at).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }),
        diamonds: r.diamonds,
        amountRp: r.amount_rp,
        status: r.status,
        note: r.note,
      }))
      applyUserFromServer(res.user, mappedRews)
      setAuthModalOpen(false)
      playLevelUp(muted)
    } catch (err: any) {
      setAuthError(err?.message || 'Gagal login')
    } finally {
      setAuthLoading(false)
    }
  }

  const handleLogout = () => {
    setToken(null)
    setAuthUser(null)
    setScreen('home')
    playClick(muted)
  }

  const handleUnlockSticker = (stickerId: string, emoji: string, cost: number) => {
    if (progress.unlockedStickers.includes(stickerId)) {
      playClick(muted)
      setProgress((prev) => ({ ...prev, activeAvatar: emoji }))
      return
    }
    if (progress.stars < cost) {
      playWrong(muted)
      return
    }
    playLevelUp(muted)
    confetti({ particleCount: 60, spread: 70, origin: { y: 0.6 } })
    setProgress((prev) => ({
      ...prev,
      stars: prev.stars - cost,
      unlockedStickers: [...prev.unlockedStickers, stickerId],
      activeAvatar: emoji,
    }))
  }

  const handleAddQuestion = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newQ.prompt.trim()) return

    const qType = newQ.type
    let options: string[] = []
    let correctIndex = 0
    let correctIndicesJSON: string | undefined
    let orderItemsJSON: string | undefined
    let matchPairsJSON: string | undefined

    if (qType === 'choice' || qType === 'balloon') {
      options = [newQ.opt0, newQ.opt1, newQ.opt2, newQ.opt3].map((o) => o.trim()).filter(Boolean)
      if (options.length < 2) return
      correctIndex = Math.min(newQ.correctIndex, options.length - 1)
    } else if (qType === 'multi') {
      options = [newQ.opt0, newQ.opt1, newQ.opt2, newQ.opt3].map((o) => o.trim()).filter(Boolean)
      if (options.length < 2 || newQ.correctIndices.length === 0) return
      correctIndicesJSON = JSON.stringify(newQ.correctIndices.filter((i) => i < options.length))
    } else if (qType === 'truefalse') {
      options = ['Benar', 'Salah']
      correctIndex = newQ.correctIndex === 0 ? 0 : 1
    } else if (qType === 'order') {
      const items = newQ.orderItems.map((s) => s.trim()).filter(Boolean)
      if (items.length < 2) return
      orderItemsJSON = JSON.stringify(items)
    } else if (qType === 'match') {
      const pairs = newQ.matchPairs.filter((p) => p.left.trim() && p.right.trim())
      if (pairs.length < 2) return
      matchPairsJSON = JSON.stringify(pairs)
    }

    const explanationText = newQ.explanation.trim() || 'Jawaban benar! Hebat!'
    if (authUser && getToken()) {
      try {
        const saved = await gameApi.createQuestion({
          mode_tema: newQ.modeTema,
          jenjang: newQ.jenjang,
          kelas: newQ.kelas,
          mata_pelajaran: newQ.mataPelajaran,
          world_id: newQ.worldId,
          level: Number(newQ.level) || 1,
          type: qType,
          emoji: newQ.emoji.trim() || '🎯',
          prompt: newQ.prompt.trim(),
          options_json: JSON.stringify(options),
          correct_index: correctIndex,
          correct_indices_json: correctIndicesJSON,
          order_items_json: orderItemsJSON,
          match_pairs_json: matchPairsJSON,
          explanation: explanationText,
        })
        setQuestions((prev) => [...prev, mapApiQuestion(saved)])
      } catch (err: any) {
        alert(err?.message || 'Gagal menyimpan soal ke database')
        return
      }
    } else {
      const created: Question = {
        id: `custom-${Date.now()}`,
        modeTema: newQ.modeTema,
        jenjang: newQ.jenjang,
        kelas: newQ.kelas,
        mataPelajaran: newQ.mataPelajaran,
        worldId: newQ.worldId,
        level: Number(newQ.level) || 1,
        type: qType,
        emoji: newQ.emoji.trim() || '🎯',
        prompt: newQ.prompt.trim(),
        options,
        correctIndex,
        correctIndices: newQ.correctIndices.length > 0 ? newQ.correctIndices : undefined,
        orderItems: qType === 'order' ? newQ.orderItems.filter((s) => s.trim()) : undefined,
        matchPairs:
          qType === 'match'
            ? newQ.matchPairs.filter((p) => p.left.trim() && p.right.trim())
            : undefined,
        explanation: explanationText,
      }
      setQuestions((prev) => [...prev, created])
    }

    setNewQ({
      ...newQ,
      prompt: '',
      opt0: '',
      opt1: '',
      opt2: '',
      opt3: '',
      correctIndices: [],
      orderItems: ['', '', '', ''],
      matchPairs: [
        { left: '', right: '' },
        { left: '', right: '' },
        { left: '', right: '' },
      ],
      explanation: '',
    })
    playCorrect(muted)
  }

  const handleDeleteQuestion = async (id: string) => {
    if (authUser && getToken()) {
      try {
        await gameApi.deleteQuestion(id)
      } catch (err: any) {
        alert(err?.message || 'Gagal menghapus soal')
        return
      }
    }
    setQuestions((prev) => prev.filter((item) => item.id !== id))
  }

  const handleResetDefaultQuestions = () => {
    if (!confirm('Kembalikan daftar soal ke soal bawaan awal?')) return
    setQuestions(DEFAULT_QUESTIONS)
  }

  const qType = currentQ?.type || 'choice'

  return (
    <div className="min-h-screen bg-gradient-to-b from-sky-100 via-amber-50/40 to-emerald-50 pb-12">
      {/* Top Navbar Ceria */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b-2 border-sky-100 shadow-xs">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              playClick(muted)
              setScreen(isSuperAdmin ? 'admin' : isRaja ? 'throne' : 'home')
            }}
            className="flex items-center gap-2.5 cursor-pointer group"
          >
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-300 to-orange-400 flex items-center justify-center text-2xl shadow-sm group-hover:scale-105 transition">
              {isSuperAdmin ? '⚡' : isRaja ? '👑' : progress.activeAvatar}
            </div>
            <div className="text-left">
              <div className="text-base sm:text-lg font-black text-slate-800 leading-tight">
                Petualangan Pintar
              </div>
              <div className="text-[11px] font-bold text-sky-600">
                {isSuperAdmin
                  ? 'Kerajaan Belajar • Mode Superadmin'
                  : isRaja
                    ? 'Kerajaan Belajar • Mode Raja'
                    : isAnak
                      ? 'Ksatria • Mode Belajar'
                      : 'Peta Petualangan & Mini-Game'}
              </div>
            </div>
          </button>

          <div className="flex items-center gap-2">
            {/* Menu Khusus Pemain / Anak (Bintang, Berlian, Stiker) */}
            {isAnak && (
              <>
                <div className="px-3 py-1.5 rounded-2xl bg-amber-100 border-2 border-amber-300 flex items-center gap-1.5 font-black text-amber-800 text-sm shadow-2xs">
                  <Star size={17} className="fill-amber-400 text-amber-500" />
                  <span>{progress.stars}</span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    playClick(muted)
                    setScreen(screen === 'rewards' ? 'home' : 'rewards')
                  }}
                  className={`px-3 py-1.5 rounded-2xl border-2 flex items-center gap-1.5 font-black text-sm shadow-2xs transition cursor-pointer ${screen === 'rewards'
                    ? 'bg-cyan-600 border-cyan-700 text-white'
                    : 'bg-cyan-100 border-cyan-300 text-cyan-900 hover:bg-cyan-200'
                    }`}
                  title="Tabungan Berlian & Hadiah Orang Tua"
                >
                  <Gem size={16} className={screen === 'rewards' ? 'text-white' : 'text-cyan-600'} />
                  <span>{progress.diamonds}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playClick(muted)
                    setScreen(screen === 'stickers' ? 'home' : 'stickers')
                  }}
                  className={`px-3 py-2 rounded-2xl border-2 text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer ${screen === 'stickers'
                    ? 'bg-purple-600 border-purple-700 text-white'
                    : 'bg-purple-50 border-purple-200 text-purple-700 hover:bg-purple-100'
                    }`}
                >
                  <Gift size={16} />
                  <span className="hidden sm:inline">Stiker</span>
                </button>
              </>
            )}

            {/* Menu Khusus Superadmin */}
            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => {
                  playClick(muted)
                  setScreen('admin')
                }}
                className={`px-3 py-2 rounded-2xl border-2 text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer ${screen === 'admin'
                    ? 'bg-indigo-700 border-indigo-800 text-white'
                    : 'bg-indigo-50 border-indigo-200 text-indigo-800 hover:bg-indigo-100'
                  }`}
              >
                <ShieldAlert size={15} />
                <span className="hidden sm:inline">Superadmin</span>
              </button>
            )}

            {/* Menu Khusus Orang Tua / Guru / Superadmin (Singgasana Raja & Kelola Soal) */}
            {canManage && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    playClick(muted)
                    setScreen(screen === 'throne' ? (isSuperAdmin ? 'admin' : 'home') : 'throne')
                  }}
                  className={`px-3 py-2 rounded-2xl border-2 text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer ${screen === 'throne'
                      ? 'bg-amber-500 border-amber-600 text-slate-900'
                      : 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100'
                    }`}
                >
                  <Crown size={15} />
                  <span className="hidden sm:inline">
                    {isSuperAdmin ? 'Bank Soal & Raja' : 'Singgasana Raja'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playClick(muted)
                    setScreen(screen === 'manage' ? (isSuperAdmin ? 'admin' : 'throne') : 'manage')
                  }}
                  className={`p-2 rounded-2xl border-2 transition cursor-pointer ${screen === 'manage'
                    ? 'bg-slate-800 border-slate-900 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  title="Kelola Soal Lokal"
                >
                  <Settings size={18} />
                </button>
              </>
            )}

            {/* Mute / Unmute */}
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              className="p-2 rounded-2xl border-2 border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100 transition cursor-pointer"
              title={muted ? 'Nyalakan Suara' : 'Matikan Suara'}
            >
              {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </button>

            {/* Akun / Login */}
            {authUser ? (
              <div className="flex items-center gap-1.5">
                <span className="hidden md:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                  <UserCircle2 size={14} />
                  {isSuperAdmin
                    ? `⚡ ${authUser.nama_lengkap}`
                    : isRaja
                      ? `👑 ${authUser.nama_lengkap}`
                      : `🛡️ ${authUser.nama_lengkap}`}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="p-2 rounded-2xl border-2 border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 transition cursor-pointer"
                  title="Keluar Akun"
                >
                  <LogOut size={16} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  playClick(muted)
                  setAuthError('')
                  setAuthModalOpen(true)
                }}
                className="px-3 py-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <LogIn size={15} />
                <span>Masuk</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 pt-6">
        {!authUser ? (
          <div className="max-w-2xl mx-auto mt-6 bg-white rounded-3xl border-2 border-sky-200 shadow-lg p-6 sm:p-8 space-y-6 animate-pop text-center">
            <div className="w-20 h-20 mx-auto rounded-3xl bg-gradient-to-br from-amber-300 to-orange-400 flex items-center justify-center text-4xl shadow-md">
              🏰
            </div>
            <div className="space-y-2">
              <h1 className="text-2xl sm:text-3xl font-black text-slate-800">
                Selamat Datang di Kerajaan Belajar
              </h1>
              <p className="text-sm text-slate-600">
                Silakan masuk terlebih dahulu sesuai peranmu agar menu dan materi belajar tampil sesuai aturan kerajaan.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-left text-xs">
              <div className="rounded-2xl bg-indigo-50 border-2 border-indigo-200 p-4 space-y-2 flex flex-col justify-between">
                <div className="space-y-1.5">
                  <div className="font-black text-sm text-indigo-900">⚡ Superadmin</div>
                  <p className="text-indigo-800">
                    Kelola semua akun (Orang Tua, Guru, Anak), Master Kurikulum, &amp; Bank Soal global.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={() => handleQuickLogin('superadmin', '123456')}
                  className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black cursor-pointer transition"
                >
                  Masuk Demo Admin
                </button>
              </div>

              <div className="rounded-2xl bg-amber-50 border-2 border-amber-200 p-4 space-y-2 flex flex-col justify-between">
                <div className="space-y-1.5">
                  <div className="font-black text-sm text-amber-900">👑 Raja / Orang Tua</div>
                  <p className="text-amber-800">
                    Atur tema soal Formal (TK–SMA) atau Bebas, kelola akun anak, &amp; setujui berlian.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={() => handleQuickLogin('orangtua', '123456')}
                  className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-900 font-black cursor-pointer transition"
                >
                  Masuk Demo Raja
                </button>
              </div>

              <div className="rounded-2xl bg-sky-50 border-2 border-sky-200 p-4 space-y-2 flex flex-col justify-between">
                <div className="space-y-1.5">
                  <div className="font-black text-sm text-sky-900">🛡️ Ksatria / Anak</div>
                  <p className="text-sky-800">
                    Mainkan peta petualangan &amp; mini-game, kumpulkan bintang &amp; berlian, lalu ajukan hadiah.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={() => handleQuickLogin('anak', '123456')}
                  className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-black cursor-pointer transition"
                >
                  Masuk Demo Anak
                </button>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => {
                  playClick(muted)
                  setAuthError('')
                  setAuthModalOpen(true)
                }}
                className="px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm inline-flex items-center gap-2 shadow-sm cursor-pointer transition"
              >
                <LogIn size={17} />
                <span>Masuk / Daftar dengan Akun Sendiri</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* === SCREEN 1: HOME (PILIH PELAJARAN & PERMAINAN ANAK) === */}
            {screen === 'home' && (
              <ChildHomeHub
                authUser={authUser}
                muted={muted}
                stars={progress.stars}
                diamonds={progress.diamonds}
                bestStreak={progress.bestStreak}
                completedLevels={progress.completedLevels}
                levelStars={progress.levelStars}
                petId={progress.petId}
                petXp={progress.petXp}
                petBounce={petBounce}
                activePet={activePet}
                activePetStage={activePetStage}
                nextPetStage={nextPetStage}
                visibleQuestions={visibleQuestions}
                worlds={worldCatalog}
                masterMapel={masterMapel}
                selectedMapel={selectedMapel}
                dailyState={dailyState}
                unlockedStickersCount={progress.unlockedStickers.length}
                onClaimQuest={handleClaimQuest}
                onOpenSpin={() => setSpinModalOpen(true)}
                onSelectMapel={setSelectedMapel}
                onSelectPet={(petId) => setProgress((prev) => ({ ...prev, petId }))}
                onFeedPet={handleFeedPet}
                onOpenMap={(worldId) => {
                  playClick(muted)
                  setActiveWorld(worldId)
                  setScreen('map')
                }}
                onStartQuickPlay={startQuickPlay}
                onOpenArcade={(mode) => setScreen(mode)}
              />
            )}

            {/* === SCREEN 1B: PETA HARTA KARUN === */}
            {screen === 'map' && (
              <TreasureMap
                world={activeWorldInfo}
                questions={mapelFilteredQuestions.filter((q) => q.worldId === activeWorld)}
                completedLevels={progress.completedLevels}
                levelStars={progress.levelStars}
                claimedChests={progress.claimedChests}
                petEmoji={activePetStage.emoji}
                activeMapelLabel={selectedMapel}
                onBack={() => {
                  playClick(muted)
                  setScreen('home')
                }}
                onSelectLevel={(lvl) => startLevel(activeWorld, lvl)}
                onClaimChest={() => handleClaimChest(activeWorld)}
              />
            )}

            {/* === SCREEN 1C: MODE ARKADE & GAME AKSI === */}
            {screen === 'timeattack' && (
              <TimeAttackGame
                muted={muted}
                questions={mapelFilteredQuestions}
                onBack={() => {
                  playClick(muted)
                  setScreen('home')
                }}
                onEarnStars={(s, correct, total) =>
                  awardArcadeStars(
                    'timeattack',
                    s,
                    Math.max(1, Math.floor(s / 10)),
                    correct || 0,
                    total || 0
                  )
                }
              />
            )}
            {screen === 'memory' && (
              <MemoryFlipGame
                muted={muted}
                questions={mapelFilteredQuestions}
                onBack={() => {
                  playClick(muted)
                  setScreen('home')
                }}
                onEarnStars={(s) => awardArcadeStars('memory', s, 3)}
              />
            )}
            {screen === 'duel' && (
              <Duel2PGame
                muted={muted}
                questions={mapelFilteredQuestions}
                onBack={() => {
                  playClick(muted)
                  setScreen('home')
                }}
                onEarnStars={(s) => awardArcadeStars('duel', s, 2)}
              />
            )}
            {screen === 'boss' && (
              <BossBattleGame
                muted={muted}
                petEmoji={activePetStage.emoji}
                questions={mapelFilteredQuestions}
                onBack={() => {
                  playClick(muted)
                  setScreen('home')
                }}
                onComplete={(starsEarned, diamondsEarned, correct, total) =>
                  awardArcadeStars('boss', starsEarned, diamondsEarned, correct, total)
                }
              />
            )}
            {screen === 'meteor' && (
              <MeteorCatchGame
                muted={muted}
                questions={mapelFilteredQuestions}
                onBack={() => {
                  playClick(muted)
                  setScreen('home')
                }}
                onComplete={(starsEarned, diamondsEarned, correct, total) =>
                  awardArcadeStars('meteor', starsEarned, diamondsEarned, correct, total)
                }
              />
            )}
            {screen === 'scramble' && (
              <WordScrambleGame
                muted={muted}
                questions={mapelFilteredQuestions}
                onBack={() => {
                  playClick(muted)
                  setScreen('home')
                }}
                onComplete={(starsEarned, diamondsEarned, correct, total) =>
                  awardArcadeStars('scramble', starsEarned, diamondsEarned, correct, total)
                }
              />
            )}

            {/* === SCREEN 2: BERMAIN KUIS & MINI-GAME === */}
            {screen === 'play' && (
              <div className="max-w-2xl mx-auto space-y-5 animate-pop">
                {/* Bar Atas */}
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      playClick(muted)
                      setScreen(playContext.mode === 'quick' ? 'home' : 'map')
                    }}
                    className="px-3.5 py-2 rounded-2xl bg-white border-2 border-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1.5 hover:bg-slate-50 cursor-pointer"
                  >
                    <ArrowLeft size={16} />
                    <span>{playContext.mode === 'quick' ? 'Ke Beranda' : 'Ke Peta'}</span>
                  </button>

                  <div
                    className={`px-3.5 py-1.5 rounded-2xl font-extrabold text-xs ${playContext.mode === 'quick'
                        ? 'bg-sky-100 text-sky-900'
                        : activeWorldInfo.badgeBg
                      }`}
                  >
                    {playContext.mode === 'quick'
                      ? `${playContext.emoji} ${playContext.title}`
                      : `${activeWorldInfo.emoji} ${activeWorldInfo.title} • Level ${activeLevel}`}
                  </div>

                  {streak >= 2 && (
                    <div className="px-3 py-1.5 rounded-2xl bg-orange-100 border-2 border-orange-300 text-orange-700 font-black text-xs flex items-center gap-1 animate-bounce">
                      <Flame size={15} className="fill-orange-500 text-orange-500" />
                      <span>{streak}x Kombo!</span>
                    </div>
                  )}
                </div>

                {levelDone ? (
                  /* Layar Kemenangan Level */
                  (() => {
                    const earnedIslandStars = calcIslandStars(sessionCorrect, levelQuestions.length)
                    return (
                      <div className="bg-white rounded-3xl border-4 border-amber-300 p-8 text-center space-y-5 shadow-lg animate-pop">
                        {/* Bintang Pulau (3 jika benar semua, 2 jika benar sebagian) */}
                        <div className="flex items-center justify-center gap-3">
                          {[1, 2, 3].map((slot) => {
                            const lit = slot <= earnedIslandStars
                            return (
                              <div
                                key={slot}
                                className={`transition-transform ${slot === 2 ? '-translate-y-2 scale-110' : ''
                                  }`}
                              >
                                <Star
                                  size={46}
                                  className={
                                    lit
                                      ? 'fill-amber-400 text-amber-500 drop-shadow-md'
                                      : 'fill-slate-100 text-slate-300'
                                  }
                                />
                              </div>
                            )
                          })}
                        </div>

                        <div className="text-4xl">{activePetStage.emoji} {earnedIslandStars > 0 ? '🏆' : '💪'}</div>
                        <h2 className="text-2xl sm:text-3xl font-black text-slate-800">
                          {earnedIslandStars === 3
                            ? playContext.mode === 'quick'
                              ? `Sempurna! ${playContext.title} 3 Bintang!`
                              : `Sempurna! Pulau Level ${activeLevel} (3 ⭐)!`
                            : earnedIslandStars === 2
                              ? playContext.mode === 'quick'
                                ? `Bagus! ${playContext.title} Selesai (2 ⭐)`
                                : `Bagus! Pulau Level ${activeLevel} Selesai (2 ⭐)`
                              : 'Yuk Coba Lagi!'}
                        </h2>
                        <p className="text-sm text-slate-600">
                          Kamu menjawab benar <strong>{sessionCorrect}</strong> dari{' '}
                          <strong>{levelQuestions.length}</strong> tantangan dan mengumpulkan{' '}
                          <strong className="text-amber-600">+{sessionStars} Bintang ⭐</strong> &amp;{' '}
                          <strong className="text-cyan-600">+{sessionDiamonds} Berlian 💎</strong>!
                        </p>
                        {earnedIslandStars === 2 && (
                          <div className="inline-block px-4 py-1.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
                            💡 Jawab benar semua untuk meraih 3 Bintang penuh!
                          </div>
                        )}
                        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                          <button
                            type="button"
                            onClick={() =>
                              playContext.mode === 'quick'
                                ? startQuickPlay(playContext.quickGameType, playContext.title, playContext.emoji)
                                : startLevel(activeWorld, activeLevel)
                            }
                            className="px-5 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-extrabold text-sm flex items-center gap-2 cursor-pointer"
                          >
                            <RotateCcw size={16} />
                            <span>{earnedIslandStars < 3 ? 'Main Lagi (Kejar 3 ⭐)' : 'Main Lagi'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setScreen(playContext.mode === 'quick' ? 'home' : 'map')}
                            className="px-6 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-extrabold text-sm shadow-md cursor-pointer"
                          >
                            {playContext.mode === 'quick' ? 'Pilih Permainan Lain 🎮' : 'Lanjut ke Peta 🗺️'}
                          </button>
                        </div>
                      </div>
                    )
                  })()
                ) : currentQ ? (
                  <div
                    key={currentQ.id}
                    className="bg-white rounded-3xl border-2 border-sky-200 p-5 sm:p-7 shadow-md space-y-6 animate-pop"
                  >
                    {/* Progress Bar */}
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs font-extrabold text-slate-500">
                        <span>Tantangan {qIndex + 1} dari {levelQuestions.length}</span>
                        <span>+{sessionStars} ⭐ &bull; +{sessionDiamonds} 💎</span>
                      </div>
                      <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-sky-400 to-emerald-500 rounded-full transition-all duration-300"
                          style={{ width: `${((qIndex + 1) / levelQuestions.length) * 100}%` }}
                        />
                      </div>
                    </div>

                    {/* Ilustrasi & Pertanyaan */}
                    <div className="text-center space-y-3">
                      <div className="inline-flex items-center gap-2 px-5 py-3 rounded-3xl bg-sky-50 border-2 border-sky-100 text-4xl sm:text-5xl tracking-wider">
                        <span>{currentQ.emoji}</span>
                      </div>
                      <h2 className="text-lg sm:text-2xl font-black text-slate-800 leading-snug">
                        {currentQ.prompt}
                      </h2>
                      <button
                        type="button"
                        onClick={() => speakText(currentQ.prompt, muted)}
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-xs cursor-pointer transition"
                      >
                        <Volume2 size={15} />
                        <span>Bacakan Soal</span>
                      </button>

                      {/* Bar Power-Up Bantuan */}
                      {selectedIdx === null && (
                        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                          {(qType === 'choice' || qType === 'balloon') &&
                            currentQ.options.length >= 3 && (
                              <button
                                type="button"
                                disabled={
                                  eliminatedIndices.length > 0 || progress.stars < 5
                                }
                                onClick={useFiftyFifty}
                                className="px-3 py-1.5 rounded-full bg-purple-100 hover:bg-purple-200 disabled:opacity-40 text-purple-900 font-black text-[11px] cursor-pointer transition"
                              >
                                🪄 50:50 (-5 ⭐)
                              </button>
                            )}
                          <button
                            type="button"
                            disabled={Boolean(petHintText) || progress.stars < 3}
                            onClick={usePetHint}
                            className="px-3 py-1.5 rounded-full bg-sky-100 hover:bg-sky-200 disabled:opacity-40 text-sky-900 font-black text-[11px] cursor-pointer transition"
                          >
                            {activePetStage.emoji} Tanya Pet (-3 ⭐)
                          </button>
                          <button
                            type="button"
                            disabled={shieldActive || progress.stars < 8}
                            onClick={useStreakShield}
                            className={`px-3 py-1.5 rounded-full font-black text-[11px] transition cursor-pointer ${
                              shieldActive
                                ? 'bg-emerald-500 text-white'
                                : 'bg-emerald-100 hover:bg-emerald-200 disabled:opacity-40 text-emerald-900'
                            }`}
                          >
                            {shieldActive ? '🛡️ Perisai Aktif!' : '🛡️ Perisai Kombo (-8 ⭐)'}
                          </button>
                        </div>
                      )}

                      {petHintText && selectedIdx === null && (
                        <div className="mx-auto max-w-md p-3 rounded-2xl bg-sky-50 border-2 border-sky-200 text-sky-900 text-xs font-bold flex items-start gap-2 text-left animate-pop">
                          <span className="text-xl shrink-0">{activePetStage.emoji}</span>
                          <span>
                            <strong>Petunjuk {activePetStage.name}:</strong> {petHintText}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Renderer Sesuai Jenis Mini-Game */}
                    {qType === 'balloon' ? (
                      <BalloonGame
                        options={currentQ.options}
                        correctIndex={currentQ.correctIndex}
                        answered={selectedIdx !== null}
                        selectedIdx={selectedIdx}
                        eliminatedIndices={eliminatedIndices}
                        onPick={handleAnswerChoice}
                      />
                    ) : qType === 'order' && currentQ.orderItems ? (
                      <OrderGame
                        orderItems={currentQ.orderItems}
                        answered={selectedIdx !== null}
                        muted={muted}
                        onComplete={(ok) => recordResult(ok, 0)}
                      />
                    ) : qType === 'match' && currentQ.matchPairs ? (
                      <MatchGame
                        matchPairs={currentQ.matchPairs}
                        answered={selectedIdx !== null}
                        muted={muted}
                        onComplete={(ok) => recordResult(ok, 0)}
                      />
                    ) : qType === 'multi' ? (
                      <div className="space-y-4">
                        <div className="text-center text-xs font-extrabold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-xl py-1.5 px-3">
                          ☑️ Pilih satu atau lebih jawaban yang benar, lalu tekan Periksa Jawaban!
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {currentQ.options.map((opt, idx) => {
                            const checked = multiSelected.includes(idx)
                            const expected = currentQ.correctIndices || []
                            const isRightOpt = expected.includes(idx)
                            let btnClass = checked
                              ? 'bg-indigo-100 border-indigo-500 text-indigo-950'
                              : 'bg-slate-50 hover:bg-indigo-50 border-slate-200 text-slate-800'

                            if (selectedIdx !== null) {
                              if (isRightOpt) {
                                btnClass = 'bg-emerald-100 border-emerald-500 text-emerald-900'
                              } else if (checked && !isRightOpt) {
                                btnClass = 'bg-rose-100 border-rose-400 text-rose-900 animate-wiggle'
                              } else {
                                btnClass = 'bg-slate-50 border-slate-200 text-slate-400 opacity-60'
                              }
                            }

                            return (
                              <button
                                key={idx}
                                type="button"
                                disabled={selectedIdx !== null}
                                onClick={() => {
                                  playClick(muted)
                                  setMultiSelected((prev) =>
                                    prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
                                  )
                                }}
                                className={`p-4 rounded-2xl border-2 font-extrabold text-base text-left transition flex items-center gap-3 cursor-pointer ${btnClass}`}
                              >
                                <span className="w-7 h-7 rounded-lg bg-white border border-slate-300 flex items-center justify-center font-black text-sm shrink-0">
                                  {checked ? '✓' : ''}
                                </span>
                                <span className="flex-1">{opt}</span>
                              </button>
                            )
                          })}
                        </div>
                        {selectedIdx === null && (
                          <div className="text-center">
                            <button
                              type="button"
                              disabled={multiSelected.length === 0}
                              onClick={() => {
                                const sortedPicked = [...multiSelected].sort((a, b) => a - b)
                                const sortedExpected = [...(currentQ.correctIndices || [])].sort(
                                  (a, b) => a - b
                                )
                                const ok =
                                  sortedPicked.length === sortedExpected.length &&
                                  sortedPicked.every((v, i) => v === sortedExpected[i])
                                recordResult(ok, 0)
                              }}
                              className="px-6 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white font-black text-sm shadow-md cursor-pointer transition"
                            >
                              Periksa Jawaban ({multiSelected.length} dipilih)
                            </button>
                          </div>
                        )}
                      </div>
                    ) : qType === 'truefalse' ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {(currentQ.options.length >= 2 ? currentQ.options.slice(0, 2) : ['Benar', 'Salah']).map(
                          (opt, idx) => {
                            const isPicked = selectedIdx === idx
                            const isRightOpt = idx === currentQ.correctIndex
                            const isTrueBtn = idx === 0
                            let btnClass = isTrueBtn
                              ? 'bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-900'
                              : 'bg-rose-50 hover:bg-rose-100 border-rose-300 text-rose-900'

                            if (selectedIdx !== null) {
                              if (isRightOpt) {
                                btnClass = 'bg-emerald-200 border-emerald-600 text-emerald-950 scale-[1.02]'
                              } else if (isPicked && !isRightOpt) {
                                btnClass = 'bg-rose-200 border-rose-500 text-rose-950 animate-wiggle'
                              } else {
                                btnClass = 'bg-slate-50 border-slate-200 text-slate-400 opacity-60'
                              }
                            }

                            return (
                              <button
                                key={idx}
                                type="button"
                                disabled={selectedIdx !== null}
                                onClick={() => handleAnswerChoice(idx)}
                                className={`p-6 rounded-3xl border-2 font-black text-xl flex items-center justify-center gap-3 cursor-pointer transition active:scale-95 ${btnClass}`}
                              >
                                <span>{isTrueBtn ? '✅' : '❌'}</span>
                                <span>{opt}</span>
                              </button>
                            )
                          }
                        )}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {currentQ.options.map((opt, idx) => {
                          const isPicked = selectedIdx === idx
                          const isRightOpt = idx === currentQ.correctIndex
                          const isEliminated = eliminatedIndices.includes(idx)
                          let btnClass =
                            'bg-slate-50 hover:bg-sky-50 border-slate-200 hover:border-sky-400 text-slate-800'

                          if (isEliminated && selectedIdx === null) {
                            btnClass = 'bg-slate-100 border-slate-200 text-slate-300 opacity-35'
                          } else if (selectedIdx !== null) {
                            if (isRightOpt) {
                              btnClass = 'bg-emerald-100 border-emerald-500 text-emerald-900 scale-[1.02]'
                            } else if (isPicked && !isRightOpt) {
                              btnClass = 'bg-rose-100 border-rose-400 text-rose-900 animate-wiggle'
                            } else {
                              btnClass = 'bg-slate-50 border-slate-200 text-slate-400 opacity-60'
                            }
                          }

                          const labels = ['A', 'B', 'C', 'D']
                          return (
                            <button
                              key={idx}
                              type="button"
                              disabled={selectedIdx !== null || isEliminated}
                              onClick={() => handleAnswerChoice(idx)}
                              className={`p-4 rounded-2xl border-2 font-extrabold text-base text-left transition flex items-center gap-3 cursor-pointer active:scale-95 disabled:cursor-not-allowed ${btnClass}`}
                            >
                              <span className="w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center font-black text-sm shrink-0 shadow-2xs">
                                {labels[idx]}
                              </span>
                              <span className="flex-1">{opt}</span>
                              {selectedIdx !== null && isRightOpt && (
                                <CheckCircle2 size={22} className="text-emerald-600 shrink-0" />
                              )}
                              {selectedIdx !== null && isPicked && !isRightOpt && (
                                <XCircle size={22} className="text-rose-600 shrink-0" />
                              )}
                            </button>
                          )
                        })}
                      </div>
                    )}

                    {/* Penjelasan & Tombol Lanjut */}
                    {selectedIdx !== null && (
                      <div
                        className={`p-4 rounded-2xl border-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-pop ${isCorrect
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                          : 'bg-amber-50 border-amber-300 text-amber-900'
                          }`}
                      >
                        <div className="text-sm font-bold flex items-center gap-2">
                          <span className="text-xl">{activePetStage.emoji}</span>
                          <span>
                            {isCorrect ? 'Hebat! ' : 'Tetap semangat! '}
                            {currentQ.explanation}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={handleNextQuestion}
                          className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs shrink-0 cursor-pointer"
                        >
                          {qIndex + 1 < levelQuestions.length ? 'Lanjut →' : 'Lihat Hasil 🏆'}
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="bg-white rounded-3xl p-8 text-center text-slate-500">
                    Belum ada soal di level ini.
                  </div>
                )}
              </div>
            )}

            {/* === SCREEN 3: KOLEKSI STIKER === */}
            {screen === 'stickers' && (
              <div className="max-w-3xl mx-auto space-y-5 animate-pop">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-black text-slate-800">
                    Koleksi Stiker &amp; Avatar Lucu 🎁
                  </h2>
                  <button
                    type="button"
                    onClick={() => setScreen('home')}
                    className="px-4 py-2 rounded-2xl bg-white border-2 border-slate-200 text-xs font-bold cursor-pointer"
                  >
                    ← Kembali Main
                  </button>
                </div>
                <p className="text-xs text-slate-600">
                  Tukarkan bintang yang sudah kamu kumpulkan untuk membuka stiker dan menjadikannya avatar profilmu!
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  {STICKERS.map((st) => {
                    const owned = progress.unlockedStickers.includes(st.id)
                    const isEquipped = progress.activeAvatar === st.emoji
                    return (
                      <div
                        key={st.id}
                        className={`bg-white rounded-3xl border-2 p-5 text-center space-y-3 ${isEquipped ? 'border-purple-500 shadow-md' : 'border-slate-200'
                          }`}
                      >
                        <div className="text-5xl">{st.emoji}</div>
                        <div className="font-black text-sm text-slate-800">{st.name}</div>
                        <button
                          type="button"
                          onClick={() => handleUnlockSticker(st.id, st.emoji, st.cost)}
                          className={`w-full py-2 rounded-xl font-extrabold text-xs cursor-pointer transition ${isEquipped
                            ? 'bg-purple-600 text-white'
                            : owned
                              ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                              : progress.stars >= st.cost
                                ? 'bg-amber-400 hover:bg-amber-500 text-slate-900'
                                : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                            }`}
                        >
                          {isEquipped
                            ? 'Sedang Dipakai ✓'
                            : owned
                              ? 'Pakai Avatar'
                              : `Buka (${st.cost} ⭐)`}
                        </button>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {/* === SCREEN 3B: TABUNGAN BERLIAN & HADIAH ORANG TUA === */}
            {screen === 'rewards' && (
              <div className="max-w-3xl mx-auto space-y-6 animate-pop">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-black text-slate-800 flex items-center gap-2">
                    <span>💎 Tabungan Berlian &amp; Hadiah Semangat</span>
                  </h2>
                  <button
                    type="button"
                    onClick={() => setScreen('home')}
                    className="px-4 py-2 rounded-2xl bg-white border-2 border-slate-200 text-xs font-bold cursor-pointer"
                  >
                    ← Kembali Main
                  </button>
                </div>

                {/* Kartu Saldo Berlian */}
                <div className="rounded-3xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white p-6 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-cyan-100">
                      Berlian Terkumpul
                    </div>
                    <div className="text-4xl font-black mt-1 flex items-center gap-2">
                      <span>💎 {progress.diamonds} Berlian</span>
                    </div>
                    <div className="text-sm text-cyan-100 mt-1 font-semibold">
                      Nilai Hadiah Orang Tua:{' '}
                      <strong className="text-white">
                        Rp {(progress.diamonds * progress.diamondRateRp).toLocaleString('id-ID')}
                      </strong>{' '}
                      (1 💎 = Rp {progress.diamondRateRp.toLocaleString('id-ID')})
                    </div>
                  </div>
                  <div className="bg-white/15 rounded-2xl p-3.5 text-xs space-y-1">
                    <div className="font-bold">Cara Dapat Berlian:</div>
                    <div>• Jawab benar: <strong>+1 💎</strong></div>
                    <div>• Kombo 3x benar: <strong>+2 💎</strong></div>
                    <div>• Buka Peti Harta Karun: <strong>+10 💎</strong></div>
                  </div>
                </div>

                {/* Panel Khusus Orang Tua */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {/* Pengaturan Nilai Berlian (Khusus Raja) atau Info Kurs (Untuk Ksatria) */}
                  {isRaja ? (
                    <div className="bg-white rounded-3xl border-2 border-slate-200 p-5 space-y-3 text-xs">
                      <div className="font-black text-sm text-slate-800">
                        ⚙️ Aturan Hadiah (Untuk Orang Tua)
                      </div>
                      <p className="text-slate-500">
                        Tentukan nilai uang saku/hadiah per 1 Berlian yang didapat anak.
                      </p>
                      <div>
                        <label className="font-bold block mb-1">Nilai 1 Berlian (Rp)</label>
                        <input
                          type="number"
                          min={0}
                          step={100}
                          value={progress.diamondRateRp}
                          onChange={(e) =>
                            setProgress((prev) => ({
                              ...prev,
                              diamondRateRp: Math.max(0, Number(e.target.value) || 0),
                            }))
                          }
                          className="w-full border border-slate-200 rounded-xl px-3 py-2.5 bg-slate-50 font-black text-sm"
                        />
                      </div>
                      <div className="flex flex-wrap gap-2 pt-1">
                        {[200, 500, 1000, 2000].map((val) => (
                          <button
                            key={val}
                            type="button"
                            onClick={() => setProgress((prev) => ({ ...prev, diamondRateRp: val }))}
                            className={`px-3 py-1.5 rounded-xl font-bold border cursor-pointer ${progress.diamondRateRp === val
                              ? 'bg-cyan-600 text-white border-cyan-700'
                              : 'bg-slate-50 text-slate-700 border-slate-200'
                              }`}
                          >
                            Rp {val.toLocaleString('id-ID')}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="bg-white rounded-3xl border-2 border-amber-200 p-5 space-y-3 text-xs">
                      <div className="font-black text-sm text-amber-900">
                        📜 Ketentuan Kurs Berlian dari Raja
                      </div>
                      <p className="text-slate-600">
                        Nilai tukar berlian ditetapkan oleh Raja / Orang Tua. Kumpulkan berlian dengan rajin belajar lalu ajukan pencairan!
                      </p>
                      <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4">
                        <div className="text-[11px] font-bold text-amber-700">Kurs Berlaku Saat Ini</div>
                        <div className="text-2xl font-black text-amber-900 mt-1">
                          1 💎 = Rp {progress.diamondRateRp.toLocaleString('id-ID')}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Tukar / Cairkan Hadiah */}
                  <form
                    onSubmit={handleRedeemDiamonds}
                    className="bg-white rounded-3xl border-2 border-emerald-200 p-5 space-y-3 text-xs"
                  >
                    <div className="font-black text-sm text-emerald-900">
                      {authUser?.role === 'ANAK'
                        ? '👑 Ajukan Tukar Berlian ke Raja'
                        : '🎁 Berikan Hadiah & Tukar Berlian'}
                    </div>
                    <div>
                      <label className="font-bold block mb-1">Jumlah Berlian Ditukar *</label>
                      <input
                        type="number"
                        required
                        min={1}
                        max={Math.max(1, progress.diamonds)}
                        placeholder={`Maksimal ${progress.diamonds} 💎`}
                        value={redeemDiamonds}
                        onChange={(e) => setRedeemDiamonds(e.target.value)}
                        className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 font-bold"
                      />
                      {Number(redeemDiamonds) > 0 && (
                        <div className="text-[11px] font-bold text-emerald-700 mt-1">
                          Setara hadiah: Rp{' '}
                          {(Number(redeemDiamonds) * progress.diamondRateRp).toLocaleString('id-ID')}
                        </div>
                      )}
                    </div>
                    <div>
                      <label className="font-bold block mb-1">Catatan Hadiah</label>
                      <input
                        type="text"
                        placeholder="Contoh: Uang jajan / Beli es krim"
                        value={redeemNote}
                        onChange={(e) => setRedeemNote(e.target.value)}
                        className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-slate-50"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={progress.diamonds <= 0}
                      className="w-full py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-black cursor-pointer"
                    >
                      {authUser?.role === 'ANAK'
                        ? 'Ajukan ke Raja 👑'
                        : 'Konfirmasi Sudah Diberikan ✓'}
                    </button>
                  </form>
                </div>

                {/* Riwayat Pemberian Hadiah */}
                <div className="bg-white rounded-3xl border-2 border-slate-200 p-5 space-y-3">
                  <div className="font-black text-sm text-slate-800">
                    Riwayat Hadiah dari Orang Tua ({progress.rewardHistory.length})
                  </div>
                  {progress.rewardHistory.length === 0 ? (
                    <div className="text-xs text-slate-400 italic py-4 text-center">
                      Belum ada penukaran berlian. Kumpulkan terus berliannya ya!
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {progress.rewardHistory.map((item) => (
                        <div
                          key={item.id}
                          className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                        >
                          <div>
                            <div className="font-bold text-slate-800">{item.note}</div>
                            <div className="text-[11px] text-slate-500">
                              {item.date} &bull; {item.diamonds} 💎 ditukar
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="font-black text-emerald-700">
                              Rp {item.amountRp.toLocaleString('id-ID')}
                            </div>
                            {item.status && (
                              <span
                                className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-black ${item.status === 'APPROVED'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : item.status === 'REJECTED'
                                      ? 'bg-rose-100 text-rose-800'
                                      : 'bg-amber-100 text-amber-800'
                                  }`}
                              >
                                {item.status === 'APPROVED'
                                  ? 'Disetujui Raja 👑'
                                  : item.status === 'REJECTED'
                                    ? 'Ditolak'
                                    : 'Menunggu Raja ⏳'}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* === SCREEN 3D: PANEL SUPERADMIN === */}
            {screen === 'admin' && isSuperAdmin && authUser && (
              <SuperAdminPanel
                currentUserId={authUser.id}
                onOpenThroneTab={(tab) => {
                  playClick(muted)
                  setThroneTab(tab)
                  setScreen('throne')
                }}
              />
            )}

            {/* === SCREEN 3C: SINGGASANA RAJA === */}
            {screen === 'throne' && canManage && (
              <KingdomThrone
                questions={questions}
                initialTab={throneTab}
                isSuperAdmin={isSuperAdmin}
                onQuestionsChange={setQuestions}
                onWorldsChange={setMasterWorlds}
                onBack={() => {
                  playClick(muted)
                  setScreen(isSuperAdmin ? 'admin' : 'home')
                }}
              />
            )}

            {/* === SCREEN 4: KELOLA SOAL (ORANG TUA / GURU) === */}
            {screen === 'manage' && canManage && (
              <div className="max-w-3xl mx-auto space-y-6 animate-pop">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-black text-slate-800">
                      Mode Orang Tua / Guru — Kelola Soal
                    </h2>
                    <p className="text-xs text-slate-500">
                      Tambahkan soal baru sesuai materi belajar anak (tersimpan otomatis di browser).
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPromptModalOpen(true)}
                      className="px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-900 text-xs font-black flex items-center gap-1.5 cursor-pointer"
                    >
                      <Wand2 size={14} />
                      <span>Buat Prompt AI</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setImportModalOpen(true)}
                      className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
                    >
                      <Upload size={14} />
                      <span>Impor JSON</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => exportQuestionsToJson(questions)}
                      className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download size={14} />
                      <span>Ekspor JSON</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleResetDefaultQuestions}
                      className="px-3 py-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer"
                    >
                      Reset Soal Bawaan
                    </button>
                    <button
                      type="button"
                      onClick={() => setScreen('home')}
                      className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold cursor-pointer"
                    >
                      ← Kembali
                    </button>
                  </div>
                </div>

                <PromptGeneratorModal
                  open={promptModalOpen}
                  onClose={() => setPromptModalOpen(false)}
                  onProceedToImport={() => {
                    setPromptModalOpen(false)
                    setImportModalOpen(true)
                  }}
                />

                <QuestionImportModal
                  open={importModalOpen}
                  questions={questions}
                  onClose={() => setImportModalOpen(false)}
                  onImported={setQuestions}
                />

                <form
                  onSubmit={handleAddQuestion}
                  className="bg-white rounded-3xl border-2 border-slate-200 p-5 space-y-4 text-xs"
                >
                  <div className="font-black text-sm text-slate-800 flex items-center gap-1.5">
                    <Plus size={16} className="text-emerald-600" />
                    <span>Tambah Soal Baru</span>
                  </div>

                  {/* Row 1: Tipe Soal, Dunia, Level, Emoji */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="font-bold block mb-1">Tipe Soal</label>
                      <select
                        value={newQ.type}
                        onChange={(e) => setNewQ({ ...newQ, type: e.target.value as QuestionType, correctIndices: [], correctIndex: 0 })}
                        className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 font-semibold"
                      >
                        <option value="choice">📝 Pilihan Ganda</option>
                        <option value="balloon">🎈 Balon</option>
                        <option value="multi">☑️ Pilih Banyak</option>
                        <option value="truefalse">✅❌ Benar / Salah</option>
                        <option value="order">🔢 Mengurutkan</option>
                        <option value="match">🧩 Memasangkan</option>
                      </select>
                    </div>
                    <div>
                      <label className="font-bold block mb-1">Dunia / Kerajaan</label>
                      <select
                        value={newQ.worldId}
                        onChange={(e) => setNewQ({ ...newQ, worldId: e.target.value as WorldId })}
                        className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 font-semibold"
                      >
                        {worldCatalog.map((w) => (
                          <option key={w.id} value={w.id}>
                            {w.emoji} {w.title}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="font-bold block mb-1">Level (Bebas 1..∞)</label>
                      <input
                        type="number"
                        min={1}
                        value={newQ.level}
                        onChange={(e) => setNewQ({ ...newQ, level: Math.max(1, Number(e.target.value) || 1) })}
                        className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 font-bold"
                      />
                    </div>
                    <div>
                      <label className="font-bold block mb-1">Emoji / Gambar</label>
                      <input
                        type="text"
                        value={newQ.emoji}
                        onChange={(e) => setNewQ({ ...newQ, emoji: e.target.value })}
                        placeholder="Contoh: 🍎🍎"
                        className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-slate-50"
                      />
                    </div>
                  </div>

                  {/* Row 2: Mode Tema, Jenjang, Kelas, Mata Pelajaran */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="font-bold block mb-1">Mode</label>
                      <select
                        value={newQ.modeTema}
                        onChange={(e) => setNewQ({ ...newQ, modeTema: e.target.value as ModeTema })}
                        className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 font-semibold"
                      >
                        <option value="BEBAS">🎮 Bebas</option>
                        <option value="FORMAL">🏫 Formal</option>
                      </select>
                    </div>
                    <div>
                      <label className="font-bold block mb-1">Jenjang</label>
                      <select
                        value={newQ.jenjang}
                        onChange={(e) => setNewQ({ ...newQ, jenjang: e.target.value as JenjangSekolah, kelas: 'SEMUA' })}
                        className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 font-semibold"
                      >
                        <option value="UMUM">Umum</option>
                        <option value="TK">TK</option>
                        <option value="SD">SD</option>
                        <option value="SMP">SMP</option>
                        <option value="SMA">SMA</option>
                      </select>
                    </div>
                    <div>
                      <label className="font-bold block mb-1">Kelas</label>
                      <select
                        value={newQ.kelas}
                        onChange={(e) => setNewQ({ ...newQ, kelas: e.target.value })}
                        className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 font-semibold"
                      >
                        {(KELAS_BY_JENJANG[newQ.jenjang] || ['SEMUA']).map((k) => (
                          <option key={k} value={k}>{k}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="font-bold block mb-1">Mata Pelajaran</label>
                      <select
                        value={newQ.mataPelajaran}
                        onChange={(e) => setNewQ({ ...newQ, mataPelajaran: e.target.value })}
                        className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 font-semibold"
                      >
                        {MAPEL_OPTIONS.map((m) => (
                          <option key={m} value={m}>{m}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Pertanyaan */}
                  <div>
                    <label className="font-bold block mb-1">Pertanyaan *</label>
                    <input
                      type="text"
                      required
                      value={newQ.prompt}
                      onChange={(e) => setNewQ({ ...newQ, prompt: e.target.value })}
                      placeholder={
                        newQ.type === 'order'
                          ? 'Contoh: Urutkan angka dari kecil ke besar!'
                          : newQ.type === 'match'
                            ? 'Contoh: Cocokkan hewan dengan makanannya!'
                            : newQ.type === 'truefalse'
                              ? 'Contoh: Matahari terbit dari arah barat.'
                              : 'Contoh: Berapa jumlah 5 + 3?'
                      }
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-slate-50"
                    />
                  </div>

                  {/* === INPUT DINAMIS SESUAI TIPE === */}

                  {/* Pilihan Ganda / Balon / Multi: 4 opsi */}
                  {(newQ.type === 'choice' || newQ.type === 'balloon' || newQ.type === 'multi') && (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {[
                          { key: 'opt0', label: 'Pilihan A *', required: true },
                          { key: 'opt1', label: 'Pilihan B *', required: true },
                          { key: 'opt2', label: 'Pilihan C (opsional)', required: false },
                          { key: 'opt3', label: 'Pilihan D (opsional)', required: false },
                        ].map((item) => (
                          <div key={item.key} className="relative">
                            <input
                              type="text"
                              required={item.required}
                              placeholder={item.label}
                              value={(newQ as any)[item.key]}
                              onChange={(e) => setNewQ({ ...newQ, [item.key]: e.target.value })}
                              className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-slate-50"
                            />
                            {newQ.type === 'multi' && (newQ as any)[item.key].trim() && (
                              <label className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={newQ.correctIndices.includes(
                                    ['opt0', 'opt1', 'opt2', 'opt3'].indexOf(item.key)
                                  )}
                                  onChange={(e) => {
                                    const idx = ['opt0', 'opt1', 'opt2', 'opt3'].indexOf(item.key)
                                    setNewQ({
                                      ...newQ,
                                      correctIndices: e.target.checked
                                        ? [...newQ.correctIndices, idx]
                                        : newQ.correctIndices.filter((i) => i !== idx),
                                    })
                                  }}
                                  className="w-4 h-4 accent-emerald-600"
                                />
                                <span className="text-[10px] font-bold text-emerald-700">Benar</span>
                              </label>
                            )}
                          </div>
                        ))}
                      </div>

                      {/* Jawaban Benar (untuk choice / balloon saja) */}
                      {(newQ.type === 'choice' || newQ.type === 'balloon') && (
                        <div>
                          <label className="font-bold block mb-1">Jawaban Benar</label>
                          <select
                            value={newQ.correctIndex}
                            onChange={(e) => setNewQ({ ...newQ, correctIndex: Number(e.target.value) })}
                            className="w-full sm:w-1/3 border border-slate-200 rounded-xl px-3 py-2 bg-slate-50 font-bold"
                          >
                            <option value={0}>Pilihan A</option>
                            <option value={1}>Pilihan B</option>
                            <option value={2}>Pilihan C</option>
                            <option value={3}>Pilihan D</option>
                          </select>
                        </div>
                      )}
                      {newQ.type === 'multi' && (
                        <div className="text-[11px] text-indigo-600 font-bold bg-indigo-50 rounded-xl px-3 py-2">
                          ☑️ Centang kotak &quot;Benar&quot; di samping setiap pilihan yang merupakan jawaban benar (bisa lebih dari satu).
                        </div>
                      )}
                    </>
                  )}

                  {/* Benar / Salah */}
                  {newQ.type === 'truefalse' && (
                    <div>
                      <label className="font-bold block mb-1">Jawaban Benar untuk Pernyataan di Atas</label>
                      <div className="flex gap-3">
                        <button
                          type="button"
                          onClick={() => setNewQ({ ...newQ, correctIndex: 0 })}
                          className={`flex-1 py-3 rounded-2xl border-2 font-black text-sm cursor-pointer transition ${newQ.correctIndex === 0
                              ? 'bg-emerald-100 border-emerald-500 text-emerald-900'
                              : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-emerald-50'
                            }`}
                        >
                          ✅ Benar
                        </button>
                        <button
                          type="button"
                          onClick={() => setNewQ({ ...newQ, correctIndex: 1 })}
                          className={`flex-1 py-3 rounded-2xl border-2 font-black text-sm cursor-pointer transition ${newQ.correctIndex === 1
                              ? 'bg-rose-100 border-rose-500 text-rose-900'
                              : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-rose-50'
                            }`}
                        >
                          ❌ Salah
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Mengurutkan */}
                  {newQ.type === 'order' && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="font-bold">Item Urutan (urutan benar dari atas ke bawah) *</label>
                        <button
                          type="button"
                          onClick={() => setNewQ({ ...newQ, orderItems: [...newQ.orderItems, ''] })}
                          className="px-2 py-1 rounded-lg bg-sky-100 text-sky-700 font-bold text-[10px] cursor-pointer hover:bg-sky-200"
                        >
                          + Tambah Item
                        </button>
                      </div>
                      {newQ.orderItems.map((item, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-lg bg-sky-100 text-sky-800 font-black text-[10px] flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <input
                            type="text"
                            required={idx < 2}
                            value={item}
                            onChange={(e) => {
                              const next = [...newQ.orderItems]
                              next[idx] = e.target.value
                              setNewQ({ ...newQ, orderItems: next })
                            }}
                            placeholder={`Item ke-${idx + 1}${idx < 2 ? ' *' : ' (opsional)'}`}
                            className="flex-1 border border-slate-200 rounded-xl px-3 py-2 bg-slate-50"
                          />
                          {newQ.orderItems.length > 2 && (
                            <button
                              type="button"
                              onClick={() => {
                                const next = newQ.orderItems.filter((_, i) => i !== idx)
                                setNewQ({ ...newQ, orderItems: next })
                              }}
                              className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      ))}
                      <div className="text-[11px] text-sky-600 font-bold bg-sky-50 rounded-xl px-3 py-2">
                        🔢 Masukkan item dalam urutan yang BENAR. Saat bermain, item akan diacak dan anak harus menyusun ulang.
                      </div>
                    </div>
                  )}

                  {/* Memasangkan */}
                  {newQ.type === 'match' && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="font-bold">Pasangan Kiri ↔ Kanan *</label>
                        <button
                          type="button"
                          onClick={() =>
                            setNewQ({ ...newQ, matchPairs: [...newQ.matchPairs, { left: '', right: '' }] })
                          }
                          className="px-2 py-1 rounded-lg bg-amber-100 text-amber-700 font-bold text-[10px] cursor-pointer hover:bg-amber-200"
                        >
                          + Tambah Pasangan
                        </button>
                      </div>
                      {newQ.matchPairs.map((pair, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded bg-amber-100 text-amber-800 font-black text-[10px] flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <input
                            type="text"
                            required={idx < 2}
                            value={pair.left}
                            onChange={(e) => {
                              const next = [...newQ.matchPairs]
                              next[idx] = { ...next[idx], left: e.target.value }
                              setNewQ({ ...newQ, matchPairs: next })
                            }}
                            placeholder={`Kiri ${idx + 1} (mis: 🐝)`}
                            className="flex-1 border border-slate-200 rounded-xl px-3 py-2 bg-slate-50"
                          />
                          <span className="text-slate-400 font-black">↔</span>
                          <input
                            type="text"
                            required={idx < 2}
                            value={pair.right}
                            onChange={(e) => {
                              const next = [...newQ.matchPairs]
                              next[idx] = { ...next[idx], right: e.target.value }
                              setNewQ({ ...newQ, matchPairs: next })
                            }}
                            placeholder={`Kanan ${idx + 1} (mis: Lebah)`}
                            className="flex-1 border border-slate-200 rounded-xl px-3 py-2 bg-slate-50"
                          />
                          {newQ.matchPairs.length > 2 && (
                            <button
                              type="button"
                              onClick={() => {
                                const next = newQ.matchPairs.filter((_, i) => i !== idx)
                                setNewQ({ ...newQ, matchPairs: next })
                              }}
                              className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      ))}
                      <div className="text-[11px] text-amber-600 font-bold bg-amber-50 rounded-xl px-3 py-2">
                        🧩 Masukkan pasangan yang benar. Saat bermain, posisi kanan akan diacak.
                      </div>
                    </div>
                  )}

                  {/* Penjelasan */}
                  <div>
                    <label className="font-bold block mb-1">Penjelasan Singkat</label>
                    <input
                      type="text"
                      value={newQ.explanation}
                      onChange={(e) => setNewQ({ ...newQ, explanation: e.target.value })}
                      placeholder="Contoh: 5 + 3 = 8!"
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 bg-slate-50"
                    />
                  </div>

                  <button
                    type="submit"
                    className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-extrabold cursor-pointer"
                  >
                    + Simpan Soal
                  </button>
                </form>

                <div className="bg-white rounded-3xl border-2 border-slate-200 p-5 space-y-3">
                  <div className="font-black text-sm text-slate-800">
                    Total Soal Tersimpan: {questions.length}
                  </div>
                  <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                    {questions.map((q) => (
                      <div
                        key={q.id}
                        className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-slate-800 truncate">
                            {q.emoji} {q.prompt}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {q.worldId} • Level {q.level} • {
                              q.type === 'choice' ? '📝 Pilihan Ganda' :
                                q.type === 'balloon' ? '🎈 Balon' :
                                  q.type === 'multi' ? '☑️ Pilih Banyak' :
                                    q.type === 'truefalse' ? '✅❌ Benar/Salah' :
                                      q.type === 'order' ? '🔢 Mengurutkan' :
                                        q.type === 'match' ? '🧩 Memasangkan' : q.type || 'choice'
                            }
                            {q.jenjang && q.jenjang !== 'UMUM' && ` • ${q.jenjang}`}
                            {q.kelas && q.kelas !== 'SEMUA' && ` (${q.kelas})`}
                            {q.mataPelajaran && q.mataPelajaran !== 'Umum' && ` • ${q.mataPelajaran}`}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteQuestion(q.id)}
                          className="p-2 text-rose-600 hover:bg-rose-50 rounded-xl cursor-pointer shrink-0"
                          title="Hapus soal"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* Modal Roda Keberuntungan */}
      <SpinWheelModal
        open={spinModalOpen}
        tickets={dailyState.spinTickets}
        muted={muted}
        onClose={() => setSpinModalOpen(false)}
        onWinReward={handleWinSpinReward}
      />

      {/* MODAL LOGIN / DAFTAR AKUN */}
      {authModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border-2 border-sky-100 space-y-4 animate-pop">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-black text-slate-800">
                  {authMode === 'login' ? 'Masuk ke Akun Belajar' : 'Daftar Akun Baru'}
                </h3>
                <p className="text-xs text-slate-500">
                  Simpan bintang, berlian &amp; soal ke database server.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                className="w-8 h-8 rounded-xl bg-slate-100 text-slate-500 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            {authMode === 'login' && (
              <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 space-y-2 text-xs">
                <div className="font-bold text-amber-900">Login Cepat Akun Demo:</div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={() => handleQuickLogin('anak', '123456')}
                    className="flex-1 py-2 rounded-xl bg-white border border-amber-300 font-bold text-slate-800 hover:bg-amber-100 cursor-pointer"
                  >
                    🦊 Anak
                  </button>
                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={() => handleQuickLogin('orangtua', '123456')}
                    className="flex-1 py-2 rounded-xl bg-white border border-amber-300 font-bold text-slate-800 hover:bg-amber-100 cursor-pointer"
                  >
                    👑 Orang Tua
                  </button>
                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={() => handleQuickLogin('superadmin', '123456')}
                    className="flex-1 py-2 rounded-xl bg-white border border-indigo-300 font-bold text-indigo-900 hover:bg-indigo-100 cursor-pointer"
                  >
                    ⚡ Admin
                  </button>
                </div>
              </div>
            )}

            <form onSubmit={handleAuthSubmit} className="space-y-3 text-xs">
              {authMode === 'register' && (
                <>
                  <div>
                    <label className="font-bold block mb-1">Nama Lengkap *</label>
                    <input
                      type="text"
                      required
                      value={authForm.nama_lengkap}
                      onChange={(e) => setAuthForm({ ...authForm, nama_lengkap: e.target.value })}
                      placeholder="Contoh: Adik Ahmad"
                      className="w-full border border-slate-200 rounded-xl px-3 py-2.5 bg-slate-50"
                    />
                  </div>
                  <div>
                    <label className="font-bold block mb-1">Daftar Sebagai</label>
                    <select
                      value={authForm.role}
                      onChange={(e) => setAuthForm({ ...authForm, role: e.target.value })}
                      className="w-full border border-slate-200 rounded-xl px-3 py-2.5 bg-slate-50 font-bold"
                    >
                      <option value="ANAK">Anak (Pemain)</option>
                      <option value="ORANG_TUA">Orang Tua / Guru</option>
                    </select>
                  </div>
                </>
              )}

              <div>
                <label className="font-bold block mb-1">Username *</label>
                <input
                  type="text"
                  required
                  value={authForm.username}
                  onChange={(e) => setAuthForm({ ...authForm, username: e.target.value })}
                  placeholder="Contoh: adik_ahmad"
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 bg-slate-50"
                />
              </div>

              <div>
                <label className="font-bold block mb-1">Password *</label>
                <input
                  type="password"
                  required
                  value={authForm.password}
                  onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                  placeholder="Minimal 4 karakter"
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 bg-slate-50"
                />
              </div>

              {authError && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs cursor-pointer"
              >
                {authLoading ? 'Memproses...' : authMode === 'login' ? 'Masuk Sekarang' : 'Daftar Akun'}
              </button>
            </form>

            <div className="text-center text-xs text-slate-500 pt-1">
              {authMode === 'login' ? (
                <>
                  Belum punya akun?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setAuthError('')
                      setAuthMode('register')
                    }}
                    className="font-bold text-emerald-700 hover:underline cursor-pointer"
                  >
                    Daftar di sini
                  </button>
                </>
              ) : (
                <>
                  Sudah punya akun?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setAuthError('')
                      setAuthMode('login')
                    }}
                    className="font-bold text-emerald-700 hover:underline cursor-pointer"
                  >
                    Masuk di sini
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
