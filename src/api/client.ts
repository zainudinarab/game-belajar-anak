import type { JenjangSekolah, MatchPair, ModeTema, Question, WorldId } from '../data/questions'

const TOKEN_KEY = 'petualangan_pintar_token_v1'

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token)
  else localStorage.removeItem(TOKEN_KEY)
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken()
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  }
  if (token) headers.Authorization = `Bearer ${token}`

  const res = await fetch(`/api/v1${path}`, { ...options, headers })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(json?.message || 'Gagal menghubungi server')
  }
  return json.data as T
}

export interface MasterJenjang {
  id: number
  kode: string
  nama: string
  urutan: number
}

export interface MasterKelas {
  id: number
  jenjang_id: number
  nama: string
  urutan: number
}

export interface MasterMapel {
  id: number
  nama: string
  ikon: string
  is_formal: boolean
}

export interface MasterWorld {
  id: string
  title: string
  subtitle: string
  emoji: string
  gradient: string
  badge_bg: string
  urutan: number
}

export interface ApiUser {
  id: number
  parent_id?: number | null
  username: string
  nama_lengkap: string
  role: 'ANAK' | 'ORANG_TUA' | 'GURU' | 'SUPERADMIN'
  target_mode: ModeTema
  jenjang: JenjangSekolah
  kelas: string
  mata_pelajaran_fokus: string
  stars: number
  diamonds: number
  diamond_rate_rp: number
  best_streak: number
  active_avatar: string
  pet_id: string
  pet_xp: number
  completed_levels: string
  level_stars?: string
  claimed_chests: string
  unlocked_stickers: string
}

export interface ApiQuestion {
  id: string
  mode_tema: ModeTema
  jenjang: JenjangSekolah
  kelas?: string
  mata_pelajaran: string
  world_id: WorldId
  level: number
  type: 'choice' | 'balloon' | 'order' | 'match' | 'multi' | 'truefalse'
  emoji: string
  prompt: string
  options_json: string
  correct_index: number
  correct_indices_json?: string
  order_items_json: string
  match_pairs_json: string
  explanation: string
}

export interface ApiRewardLog {
  id: number
  user_id: number
  user_name?: string
  diamonds: number
  amount_rp: number
  status: 'PENDING' | 'APPROVED' | 'REJECTED'
  note: string
  created_at: string
}

export interface ApiStudyLog {
  id: number
  user_id: number
  mode: string
  world_id: string
  mata_pelajaran: string
  level: number
  total_questions: number
  correct_count: number
  island_stars: number
  stars_earned: number
  diamonds_earned: number
  created_at: string
}

export interface SubjectReportStat {
  mata_pelajaran: string
  sessions: number
  total_questions: number
  correct_count: number
  accuracy: number
  stars_earned: number
}

export interface WorldStarStat {
  world_id: string
  islands_cleared: number
  three_stars: number
  two_stars: number
  total_stars: number
}

export interface ChildLearningReport {
  child: ApiUser
  summary: {
    total_sessions: number
    total_questions: number
    total_correct: number
    overall_accuracy: number
    total_islands_cleared: number
    three_star_islands: number
    two_star_islands: number
    total_island_stars: number
    last_played_at?: string | null
  }
  subject_stats: SubjectReportStat[]
  weak_subjects: SubjectReportStat[]
  world_stars: WorldStarStat[]
  recent_logs: ApiStudyLog[]
}

export function mapApiQuestion(q: ApiQuestion): Question {
  let options: string[] = []
  let correctIndices: number[] | undefined
  let orderItems: string[] | undefined
  let matchPairs: MatchPair[] | undefined
  try {
    options = JSON.parse(q.options_json || '[]')
  } catch {
    options = []
  }
  try {
    const parsed = JSON.parse(q.correct_indices_json || '[]')
    if (Array.isArray(parsed) && parsed.length > 0) correctIndices = parsed
  } catch {
    // ignore
  }
  try {
    const parsed = JSON.parse(q.order_items_json || '[]')
    if (Array.isArray(parsed) && parsed.length > 0) orderItems = parsed
  } catch {
    // ignore
  }
  try {
    const parsed = JSON.parse(q.match_pairs_json || '[]')
    if (Array.isArray(parsed) && parsed.length > 0) matchPairs = parsed
  } catch {
    // ignore
  }
  return {
    id: q.id,
    modeTema: q.mode_tema || 'BEBAS',
    jenjang: q.jenjang || 'UMUM',
    kelas: q.kelas || 'SEMUA',
    mataPelajaran: q.mata_pelajaran || 'Umum',
    worldId: q.world_id,
    level: q.level,
    type: q.type || 'choice',
    emoji: q.emoji,
    prompt: q.prompt,
    options,
    correctIndex: q.correct_index,
    correctIndices,
    orderItems,
    matchPairs,
    explanation: q.explanation,
  }
}

export const gameApi = {
  login: (username: string, password: string) =>
    request<{ token: string; user: ApiUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  register: (username: string, nama_lengkap: string, password: string, role: string) =>
    request<{ token: string; user: ApiUser }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, nama_lengkap, password, role }),
    }),
  me: () => request<ApiUser>('/auth/me'),
  saveProgress: (payload: {
    stars: number
    diamonds: number
    diamond_rate_rp: number
    best_streak: number
    active_avatar: string
    pet_id: string
    pet_xp: number
    completed_levels: string
    level_stars?: string
    claimed_chests: string
    unlocked_stickers: string
  }) =>
    request('/player/progress', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  getKingdomChildren: () =>
    request<{ children: ApiUser[]; reward_logs: ApiRewardLog[] }>('/kingdom/children'),
  getChildReport: (childId: number) =>
    request<ChildLearningReport>(`/kingdom/children/${childId}/report`),
  recordStudyLog: (payload: {
    mode: string
    world_id: string
    mata_pelajaran: string
    level: number
    total_questions: number
    correct_count: number
    island_stars: number
    stars_earned: number
    diamonds_earned: number
  }) =>
    request<ApiStudyLog>('/player/study-logs', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createChild: (payload: {
    username: string
    nama_lengkap: string
    password: string
    target_mode: ModeTema
    jenjang: JenjangSekolah
    kelas?: string
    mata_pelajaran_fokus: string
    diamond_rate_rp: number
  }) =>
    request<ApiUser>('/kingdom/children', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateChildConfig: (
    childId: number,
    payload: {
      target_mode: ModeTema
      jenjang: JenjangSekolah
      kelas?: string
      mata_pelajaran_fokus: string
      diamond_rate_rp: number
    }
  ) =>
    request(`/kingdom/children/${childId}/config`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  getQuestions: () => request<ApiQuestion[]>('/questions'),
  createQuestion: (q: {
    mode_tema: ModeTema
    jenjang: JenjangSekolah
    kelas?: string
    mata_pelajaran: string
    world_id: WorldId
    level: number
    type: string
    emoji: string
    prompt: string
    options_json: string
    correct_index: number
    correct_indices_json?: string
    order_items_json?: string
    match_pairs_json?: string
    explanation: string
  }) =>
    request<ApiQuestion>('/questions', {
      method: 'POST',
      body: JSON.stringify(q),
    }),
  updateQuestion: (
    id: string,
    q: {
      mode_tema: ModeTema
      jenjang: JenjangSekolah
      kelas?: string
      mata_pelajaran: string
      world_id: WorldId
      level: number
      type: string
      emoji: string
      prompt: string
      options_json: string
      correct_index: number
      correct_indices_json?: string
      order_items_json?: string
      match_pairs_json?: string
      explanation: string
    }
  ) =>
    request<ApiQuestion>(`/questions/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(q),
    }),
  importQuestions: (questions: Array<{
    id?: string
    mode_tema?: ModeTema
    jenjang?: JenjangSekolah
    kelas?: string
    mata_pelajaran?: string
    world_id?: WorldId
    level?: number
    type?: string
    emoji?: string
    prompt: string
    options?: string[]
    correct_index?: number
    correct_indices?: number[]
    order_items?: string[]
    match_pairs?: MatchPair[]
    explanation?: string
  }>) =>
    request<{
      imported: number
      created: number
      updated: number
      skipped: number
      questions: ApiQuestion[]
    }>('/questions/import', {
      method: 'POST',
      body: JSON.stringify({ questions }),
    }),
  deleteQuestion: (id: string) =>
    request(`/questions/${id}`, { method: 'DELETE' }),
  getRewards: () => request<ApiRewardLog[]>('/rewards'),
  requestDiamonds: (diamonds: number, note: string) =>
    request<ApiRewardLog>('/rewards/request', {
      method: 'POST',
      body: JSON.stringify({ diamonds, note }),
    }),
  approveReward: (id: number) =>
    request(`/rewards/${id}/approve`, { method: 'POST' }),
  rejectReward: (id: number) =>
    request(`/rewards/${id}/reject`, { method: 'POST' }),
  getCurriculum: () =>
    request<{
      jenjang: MasterJenjang[]
      kelas: MasterKelas[]
      mapel: MasterMapel[]
      worlds: MasterWorld[]
    }>('/master/curriculum'),
  createWorld: (payload: {
    id?: string
    title: string
    subtitle?: string
    emoji?: string
    gradient?: string
    badge_bg?: string
  }) =>
    request<MasterWorld>('/master/worlds', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteWorld: (id: string) =>
    request(`/master/worlds/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  createJenjang: (kode: string, nama: string) =>
    request<MasterJenjang>('/master/jenjang', {
      method: 'POST',
      body: JSON.stringify({ kode, nama }),
    }),
  createKelas: (jenjang_id: number, nama: string) =>
    request<MasterKelas>('/master/kelas', {
      method: 'POST',
      body: JSON.stringify({ jenjang_id, nama }),
    }),
  createMapel: (nama: string, ikon: string, is_formal: boolean) =>
    request<MasterMapel>('/master/mapel', {
      method: 'POST',
      body: JSON.stringify({ nama, ikon, is_formal }),
    }),
  getAdminUsers: () =>
    request<{ users: ApiUser[]; total_questions: number; total_rewards: number }>('/admin/users'),
  createAdminUser: (payload: {
    username: string
    nama_lengkap: string
    password: string
    role: 'SUPERADMIN' | 'ORANG_TUA' | 'GURU' | 'ANAK'
    parent_id?: number | null
  }) =>
    request<ApiUser>('/admin/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteAdminUser: (id: number) =>
    request(`/admin/users/${id}`, { method: 'DELETE' }),
}
