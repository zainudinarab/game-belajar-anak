export type WorldId = string
export type QuestionType = 'choice' | 'balloon' | 'order' | 'match' | 'multi' | 'truefalse'
export type ModeTema = 'BEBAS' | 'FORMAL'
export type JenjangSekolah = 'UMUM' | 'TK' | 'SD' | 'SMP' | 'SMA'

export const KELAS_BY_JENJANG: Record<JenjangSekolah, string[]> = {
  UMUM: ['SEMUA'],
  TK: ['SEMUA', 'TK A', 'TK B'],
  SD: ['SEMUA', 'Kelas 1', 'Kelas 2', 'Kelas 3', 'Kelas 4', 'Kelas 5', 'Kelas 6'],
  SMP: ['SEMUA', 'Kelas 7', 'Kelas 8', 'Kelas 9'],
  SMA: ['SEMUA', 'Kelas 10', 'Kelas 11', 'Kelas 12'],
}

export const MAPEL_OPTIONS = [
  'Matematika',
  'Bahasa Indonesia',
  'IPA',
  'IPS',
  'PAI / Agama',
  'Bahasa Inggris',
  'Hijaiyah',
  'Berhitung',
  'Alam',
  'Umum',
]

export interface MatchPair {
  left: string
  right: string
}

export interface Question {
  id: string
  modeTema?: ModeTema
  jenjang?: JenjangSekolah
  kelas?: string
  mataPelajaran?: string
  worldId: WorldId
  level: number
  type?: QuestionType // default 'choice'
  emoji: string
  prompt: string
  options: string[]
  correctIndex: number
  correctIndices?: number[] // untuk type 'multi' (pilih lebih dari satu)
  orderItems?: string[] // untuk type 'order' (urutan benar)
  matchPairs?: MatchPair[] // untuk type 'match'
  explanation: string
}

export interface WorldInfo {
  id: WorldId
  title: string
  subtitle: string
  emoji: string
  gradient: string
  badgeBg: string
}

export interface StickerItem {
  id: string
  name: string
  emoji: string
  cost: number
}

export interface PetInfo {
  id: string
  name: string
  stages: {
    name: string
    emoji: string
    minXp: number
  }[]
}

export const PETS: PetInfo[] = [
  {
    id: 'cat',
    name: 'Milo si Kucing',
    stages: [
      { name: 'Bayi Kucing', emoji: '🐱', minXp: 0 },
      { name: 'Kucing Pintar', emoji: '😺', minXp: 30 },
      { name: 'Singa Juara', emoji: '🦁', minXp: 80 },
    ],
  },
  {
    id: 'dino',
    name: 'Dino si Dinosaurus',
    stages: [
      { name: 'Telur Dino', emoji: '🥚', minXp: 0 },
      { name: 'Dino Ceria', emoji: '🦕', minXp: 30 },
      { name: 'Naga Hebat', emoji: '🐉', minXp: 80 },
    ],
  },
  {
    id: 'bird',
    name: 'Pipit si Burung',
    stages: [
      { name: 'Anak Ayam', emoji: '🐣', minXp: 0 },
      { name: 'Burung Cerdas', emoji: '🦜', minXp: 30 },
      { name: 'Elang Juara', emoji: '🦅', minXp: 80 },
    ],
  },
]

export const WORLDS: WorldInfo[] = [
  {
    id: 'berhitung',
    title: 'Berhitung Seru',
    subtitle: 'Tambah, kurang, dan hitung benda',
    emoji: '🧮',
    gradient: 'from-sky-400 to-blue-600',
    badgeBg: 'bg-sky-100 text-sky-800',
  },
  {
    id: 'alam',
    title: 'Tebak Hewan & Alam',
    subtitle: 'Kenali ciptaan Allah di sekitar kita',
    emoji: '🦁',
    gradient: 'from-emerald-400 to-teal-600',
    badgeBg: 'bg-emerald-100 text-emerald-800',
  },
  {
    id: 'hijaiyah',
    title: 'Huruf & Hijaiyah',
    subtitle: 'Belajar huruf hijaiyah & kata dasar',
    emoji: '📖',
    gradient: 'from-amber-400 to-orange-500',
    badgeBg: 'bg-amber-100 text-amber-800',
  },
  {
    id: 'akhlak',
    title: 'Akhlak & Doa',
    subtitle: 'Adab sehari-hari anak shalih',
    emoji: '🌟',
    gradient: 'from-purple-400 to-fuchsia-600',
    badgeBg: 'bg-purple-100 text-purple-800',
  },
]

/** Gabungkan daftar Dunia dari database (atau fallback) dengan worldId unik dari soal. */
export function mergeWorldCatalog(
  masterWorlds: WorldInfo[],
  questions: Question[] = []
): WorldInfo[] {
  const base = masterWorlds.length > 0 ? [...masterWorlds] : [...WORLDS]
  const seen = new Set(base.map((w) => w.id))
  for (const q of questions) {
    if (q.worldId && !seen.has(q.worldId)) {
      seen.add(q.worldId)
      base.push({
        id: q.worldId,
        title: q.worldId.charAt(0).toUpperCase() + q.worldId.slice(1).replace(/-/g, ' '),
        subtitle: 'Dunia petualangan belajar',
        emoji: '🏰',
        gradient: 'from-indigo-400 to-purple-600',
        badgeBg: 'bg-indigo-100 text-indigo-800',
      })
    }
  }
  return base
}

export const STICKERS: StickerItem[] = [
  { id: 'cat', name: 'Kucing Pintar', emoji: '🐱', cost: 20 },
  { id: 'rocket', name: 'Roket Juara', emoji: '🚀', cost: 40 },
  { id: 'dino', name: 'Dino Ceria', emoji: '🦕', cost: 60 },
  { id: 'panda', name: 'Panda Rajin', emoji: '🐼', cost: 80 },
  { id: 'crown', name: 'Mahkota Bintang', emoji: '👑', cost: 100 },
  { id: 'unicorn', name: 'Kuda Pelangi', emoji: '🦄', cost: 130 },
]

export const DEFAULT_QUESTIONS: Question[] = [
  // === BERHITUNG SERU ===
  {
    id: 'b-1-1',
    worldId: 'berhitung',
    level: 1,
    type: 'choice',
    emoji: '🍎🍎 + 🍎',
    prompt: 'Ada 2 apel merah, lalu Ibu memberi 1 apel lagi. Berapa jumlah apel sekarang?',
    options: ['2 Apel', '3 Apel', '4 Apel', '5 Apel'],
    correctIndex: 1,
    explanation: '2 + 1 = 3 apel! Hebat!',
  },
  {
    id: 'b-1-2',
    worldId: 'berhitung',
    level: 1,
    type: 'balloon',
    emoji: '🎈🎈🎈',
    prompt: 'Ketuk balon yang angkanya adalah hasil dari 2 + 2!',
    options: ['3', '4', '5', '6'],
    correctIndex: 1,
    explanation: '2 + 2 = 4! Balon angka 4 meletus dengan tepat!',
  },
  {
    id: 'b-1-3',
    worldId: 'berhitung',
    level: 1,
    type: 'order',
    emoji: '🔢',
    prompt: 'Ketuk angka dari yang PALING KECIL ke PALING BESAR!',
    options: [],
    correctIndex: 0,
    orderItems: ['1', '2', '3', '4'],
    explanation: 'Urutan yang benar adalah 1, 2, 3, 4!',
  },
  {
    id: 'b-2-1',
    worldId: 'berhitung',
    level: 2,
    type: 'match',
    emoji: '🧩',
    prompt: 'Cocokkan hitungan di kiri dengan jawabannya di kanan!',
    options: [],
    correctIndex: 0,
    matchPairs: [
      { left: '3 + 2', right: '5' },
      { left: '4 + 4', right: '8' },
      { left: '6 - 2', right: '4' },
    ],
    explanation: 'Semua pasangan hitunganmu benar!',
  },
  {
    id: 'b-2-2',
    worldId: 'berhitung',
    level: 2,
    type: 'balloon',
    emoji: '🚗🚗',
    prompt: 'Ada 8 mobil mainan, dipinjam adik 3. Ketuk balon sisa mobilnya!',
    options: ['4', '5', '6', '3'],
    correctIndex: 1,
    explanation: '8 - 3 = 5 mobil mainan!',
  },
  {
    id: 'b-2-3',
    worldId: 'berhitung',
    level: 2,
    type: 'choice',
    emoji: '⭐ × 2',
    prompt: 'Ada 2 kotak, masing-masing kotak berisi 4 bintang. Total bintang ada berapa?',
    options: ['6', '8', '10', '4'],
    correctIndex: 1,
    explanation: '4 + 4 = 8 bintang!',
  },
  {
    id: 'b-3-1',
    worldId: 'berhitung',
    level: 3,
    type: 'balloon',
    emoji: '💎',
    prompt: 'Tantangan Raja! Ketuk balon hasil dari 6 + 6!',
    options: ['10', '11', '12', '14'],
    correctIndex: 2,
    explanation: '6 + 6 = 12! Kamu luar biasa!',
  },
  {
    id: 'b-3-2',
    worldId: 'berhitung',
    level: 3,
    type: 'order',
    emoji: '🚀',
    prompt: 'Urutkan angka dari yang PALING BESAR ke PALING KECIL!',
    options: [],
    correctIndex: 0,
    orderItems: ['10', '8', '5', '2'],
    explanation: 'Urutan mundur yang tepat: 10, 8, 5, 2!',
  },

  // === TEBAK HEWAN & ALAM ===
  {
    id: 'a-1-1',
    worldId: 'alam',
    level: 1,
    type: 'choice',
    emoji: '🐘',
    prompt: 'Hewan besar yang punya belalai panjang dan telinga lebar adalah...',
    options: ['Jerapah', 'Gajah', 'Singa', 'Kelinci'],
    correctIndex: 1,
    explanation: 'Benar! Gajah punya belalai panjang.',
  },
  {
    id: 'a-1-2',
    worldId: 'alam',
    level: 1,
    type: 'balloon',
    emoji: '🌞',
    prompt: 'Ketuk balon benda langit yang bersinar terang di siang hari!',
    options: ['Bulan', 'Matahari', 'Bintang', 'Pelangi'],
    correctIndex: 1,
    explanation: 'Matahari menyinari bumi di siang hari!',
  },
  {
    id: 'a-1-3',
    worldId: 'alam',
    level: 1,
    type: 'match',
    emoji: '🐾',
    prompt: 'Pasangkan gambar hewan dengan namanya!',
    options: [],
    correctIndex: 0,
    matchPairs: [
      { left: '🐝', right: 'Lebah' },
      { left: '🦒', right: 'Jerapah' },
      { left: '🐢', right: 'Kura-kura' },
    ],
    explanation: 'Keren! Kamu hafal semua nama hewannya!',
  },
  {
    id: 'a-2-1',
    worldId: 'alam',
    level: 2,
    type: 'choice',
    emoji: '🌧️🌱',
    prompt: 'Apa yang dibutuhkan tanaman agar bisa tumbuh subur selain cahaya matahari?',
    options: ['Air', 'Batu', 'Plastik', 'Asap'],
    correctIndex: 0,
    explanation: 'Tanaman butuh air dan sinar matahari untuk tumbuh!',
  },
  {
    id: 'a-2-2',
    worldId: 'alam',
    level: 2,
    type: 'order',
    emoji: '🌱🌿🌳',
    prompt: 'Urutkan pertumbuhan pohon dari awal sampai besar!',
    options: [],
    correctIndex: 0,
    orderItems: ['🌱 Biji', '🌿 Tunas', '🌳 Pohon Besar'],
    explanation: 'Pohon tumbuh dari Biji → Tunas → Pohon Besar!',
  },
  {
    id: 'a-3-1',
    worldId: 'alam',
    level: 3,
    type: 'balloon',
    emoji: '🌊🐋',
    prompt: 'Tantangan Pulau! Ketuk balon hewan paling besar di lautan!',
    options: ['Ikan Badut', 'Paus Biru', 'Udang', 'Kepiting'],
    correctIndex: 1,
    explanation: 'Paus Biru adalah hewan terbesar di lautan!',
  },

  // === HURUF & HIJAIYAH ===
  {
    id: 'h-1-1',
    worldId: 'hijaiyah',
    level: 1,
    type: 'balloon',
    emoji: 'ا',
    prompt: 'Ketuk balon huruf hijaiyah pertama yang bentuknya tegak lurus!',
    options: ['Ba (ب)', 'Alif (ا)', 'Ta (ت)', 'Jim (ج)'],
    correctIndex: 1,
    explanation: 'Alif (ا) adalah huruf hijaiyah pertama!',
  },
  {
    id: 'h-1-2',
    worldId: 'hijaiyah',
    level: 1,
    type: 'choice',
    emoji: 'ب',
    prompt: 'Huruf hijaiyah yang berbentuk mangkuk dan punya 1 titik di bawah adalah...',
    options: ['Ta (ت)', 'Tsa (ث)', 'Ba (ب)', 'Nun (ن)'],
    correctIndex: 2,
    explanation: 'Ba (ب) memiliki 1 titik di bawah!',
  },
  {
    id: 'h-1-3',
    worldId: 'hijaiyah',
    level: 1,
    type: 'order',
    emoji: '📖',
    prompt: 'Susun 4 huruf hijaiyah pertama secara berurutan!',
    options: [],
    correctIndex: 0,
    orderItems: ['ا (Alif)', 'ب (Ba)', 'ت (Ta)', 'ث (Tsa)'],
    explanation: 'Betul! Alif, Ba, Ta, Tsa!',
  },
  {
    id: 'h-2-1',
    worldId: 'hijaiyah',
    level: 2,
    type: 'match',
    emoji: '✨',
    prompt: 'Pasangkan huruf hijaiyah dengan jumlah titiknya!',
    options: [],
    correctIndex: 0,
    matchPairs: [
      { left: 'ب (Ba)', right: '1 Titik Bawah' },
      { left: 'ت (Ta)', right: '2 Titik Atas' },
      { left: 'ث (Tsa)', right: '3 Titik Atas' },
    ],
    explanation: 'MasyaAllah, kamu hafal titik huruf hijaiyah!',
  },
  {
    id: 'h-3-1',
    worldId: 'hijaiyah',
    level: 3,
    type: 'order',
    emoji: '🕌',
    prompt: 'Susun huruf hijaiyah lanjutan ini secara berurutan!',
    options: [],
    correctIndex: 0,
    orderItems: ['ج (Jim)', 'ح (Ha)', 'خ (Kho)'],
    explanation: 'Benar! Jim, Ha, Kho!',
  },

  // === AKHLAK & DOA ===
  {
    id: 'k-1-1',
    worldId: 'akhlak',
    level: 1,
    type: 'balloon',
    emoji: '🍽️🤲',
    prompt: 'Ketuk balon bacaan sebelum makan dan minum!',
    options: ['Bismillah', 'Alhamdulillah', 'Subhanallah', 'Astaghfirullah'],
    correctIndex: 0,
    explanation: 'Membaca Bismillah agar makanan kita berkah!',
  },
  {
    id: 'k-1-2',
    worldId: 'akhlak',
    level: 1,
    type: 'choice',
    emoji: '🙏✨',
    prompt: 'Jika kita sudah selesai makan atau mendapat nikmat, kita mengucapkan...',
    options: ['Bismillah', 'Alhamdulillah', 'InsyaAllah', 'MasyaAllah'],
    correctIndex: 1,
    explanation: 'Alhamdulillah artinya segala puji bagi Allah!',
  },
  {
    id: 'k-2-1',
    worldId: 'akhlak',
    level: 2,
    type: 'match',
    emoji: '🌟',
    prompt: 'Cocokkan situasi dengan ucapan yang tepat!',
    options: [],
    correctIndex: 0,
    matchPairs: [
      { left: 'Mau makan', right: 'Bismillah' },
      { left: 'Selesai makan', right: 'Alhamdulillah' },
      { left: 'Masuk rumah', right: 'Assalamu\'alaikum' },
    ],
    explanation: 'Hebat! Anak shalih selalu ingat doa & adab!',
  },
  {
    id: 'k-3-1',
    worldId: 'akhlak',
    level: 3,
    type: 'balloon',
    emoji: '💖',
    prompt: 'Tantangan Akhir! Jika kita berbuat salah kepada teman, kita segera...',
    options: ['Lari', 'Minta Maaf', 'Marah', 'Menangis'],
    correctIndex: 1,
    explanation: 'Anak pemberani selalu mau meminta maaf!',
  },
]
