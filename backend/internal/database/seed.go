package database

import (
	"log"
	"os"
	"strings"

	"game-belajar-anak/backend/internal/models"

	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

// ResetAllData menghapus seluruh isi tabel aplikasi secara bersih dan mereset sequence ID.
func ResetAllData(db *gorm.DB) error {
	log.Println("Menghapus seluruh data di database...")
	return db.Exec(`TRUNCATE TABLE study_logs, reward_logs, questions, users, master_kelas, master_mapel, master_jenjang, master_worlds RESTART IDENTITY CASCADE`).Error
}

// SeedUtama mengisi data inti aplikasi: Master Jenjang, Kelas, Mapel, Dunia awal, dan akun Superadmin.
func SeedUtama(db *gorm.DB) {
	jenjangSeeds := []models.MasterJenjang{
		{Kode: "UMUM", Nama: "Semua / Umum", Urutan: 0},
		{Kode: "TK", Nama: "TK / PAUD", Urutan: 1},
		{Kode: "SD", Nama: "SD / MI", Urutan: 2},
		{Kode: "SMP", Nama: "SMP / MTs", Urutan: 3},
		{Kode: "SMA", Nama: "SMA / MA / SMK", Urutan: 4},
	}
	jenjangMap := map[string]int64{}
	for _, j := range jenjangSeeds {
		var row models.MasterJenjang
		db.Where(models.MasterJenjang{Kode: j.Kode}).FirstOrCreate(&row, j)
		jenjangMap[row.Kode] = row.ID
	}

	kelasByJenjang := map[string][]string{
		"UMUM": {"SEMUA"},
		"TK":   {"TK A", "TK B"},
		"SD":   {"Kelas 1", "Kelas 2", "Kelas 3", "Kelas 4", "Kelas 5", "Kelas 6"},
		"SMP":  {"Kelas 7", "Kelas 8", "Kelas 9"},
		"SMA":  {"Kelas 10", "Kelas 11", "Kelas 12"},
	}
	for kode, list := range kelasByJenjang {
		jid := jenjangMap[kode]
		for idx, nama := range list {
			var k models.MasterKelas
			db.Where("jenjang_id = ? AND nama = ?", jid, nama).FirstOrCreate(&k, models.MasterKelas{
				JenjangID: jid,
				Nama:      nama,
				Urutan:    idx + 1,
			})
		}
	}

	mapelSeeds := []models.MasterMapel{
		{Nama: "Matematika", Ikon: "📐", IsFormal: true},
		{Nama: "Bahasa Indonesia", Ikon: "📖", IsFormal: true},
		{Nama: "IPA", Ikon: "🔬", IsFormal: true},
		{Nama: "IPS", Ikon: "🌍", IsFormal: true},
		{Nama: "PAI / Agama", Ikon: "🕌", IsFormal: true},
		{Nama: "Bahasa Inggris", Ikon: "🇬🇧", IsFormal: true},
		{Nama: "Hijaiyah", Ikon: "✨", IsFormal: false},
		{Nama: "Berhitung", Ikon: "🧮", IsFormal: false},
		{Nama: "Alam", Ikon: "🌿", IsFormal: false},
		{Nama: "Umum", Ikon: "🎯", IsFormal: false},
	}
	for _, m := range mapelSeeds {
		var row models.MasterMapel
		db.Where(models.MasterMapel{Nama: m.Nama}).FirstOrCreate(&row, m)
	}

	worldSeeds := []models.MasterWorld{
		{ID: "berhitung", Title: "Berhitung Seru", Subtitle: "Tambah, kurang, dan hitung benda", Emoji: "🧮", Gradient: "from-sky-400 to-blue-600", BadgeBg: "bg-sky-100 text-sky-800", Urutan: 1},
		{ID: "alam", Title: "Tebak Hewan & Alam", Subtitle: "Kenali ciptaan Allah di sekitar kita", Emoji: "🦁", Gradient: "from-emerald-400 to-teal-600", BadgeBg: "bg-emerald-100 text-emerald-800", Urutan: 2},
		{ID: "hijaiyah", Title: "Huruf & Hijaiyah", Subtitle: "Belajar huruf hijaiyah & kata dasar", Emoji: "📖", Gradient: "from-amber-400 to-orange-500", BadgeBg: "bg-amber-100 text-amber-800", Urutan: 3},
		{ID: "akhlak", Title: "Akhlak & Doa", Subtitle: "Adab sehari-hari anak shalih", Emoji: "🌟", Gradient: "from-purple-400 to-fuchsia-600", BadgeBg: "bg-purple-100 text-purple-800", Urutan: 4},
	}
	for _, w := range worldSeeds {
		var row models.MasterWorld
		db.Where(models.MasterWorld{ID: w.ID}).FirstOrCreate(&row, w)
	}

	// Akun inti Superadmin
	var admin models.User
	if err := db.Where("username = ?", "superadmin").First(&admin).Error; err != nil {
		hash, _ := bcrypt.GenerateFromPassword([]byte("123456"), bcrypt.DefaultCost)
		admin = models.User{
			Username:     "superadmin",
			NamaLengkap:  "Super Admin Kerajaan",
			PasswordHash: string(hash),
			Role:         "SUPERADMIN",
			ActiveAvatar: "⚡",
		}
		db.Create(&admin)
		log.Println("[Seeder Utama] Akun Superadmin dibuat: superadmin / 123456")
	}

	syncUserAndQuestionRelations(db)
	log.Println("[Seeder Utama] Master kurikulum, dunia awal, dan superadmin siap.")
}

// SeedDummy mengisi data contoh: akun demo (orangtua, anak kelas 2, anak bebas), dunia ekstra, dan bank soal contoh.
func SeedDummy(db *gorm.DB) {
	// Pastikan data utama tersedia dulu
	SeedUtama(db)

	var raja models.User
	if err := db.Where("username = ?", "orangtua").First(&raja).Error; err != nil {
		hash, _ := bcrypt.GenerateFromPassword([]byte("123456"), bcrypt.DefaultCost)
		raja = models.User{
			Username:     "orangtua",
			NamaLengkap:  "Raja & Ratu (Orang Tua)",
			PasswordHash: string(hash),
			Role:         "ORANG_TUA",
			Stars:        20,
			ActiveAvatar: "👑",
		}
		db.Create(&raja)
		log.Println("[Seeder Dummy] Akun Orang Tua dibuat: orangtua / 123456")
	}

	var anak models.User
	if err := db.Where("username = ?", "anak").First(&anak).Error; err != nil {
		hash, _ := bcrypt.GenerateFromPassword([]byte("123456"), bcrypt.DefaultCost)
		pid := raja.ID
		anak = models.User{
			ParentID:     &pid,
			Username:     "anak",
			NamaLengkap:  "Ksatria Kelas 2",
			PasswordHash: string(hash),
			Role:         "ANAK",
			TargetMode:   "FORMAL",
			Jenjang:      "SD",
			Kelas:        "Kelas 2",
			Stars:        30,
			Diamonds:     15,
			ActiveAvatar: "🦊",
		}
		db.Create(&anak)
		log.Println("[Seeder Dummy] Akun Anak (SD Kelas 2) dibuat: anak / 123456")
	}

	var anakBebas models.User
	if err := db.Where("username = ?", "anak_bebas").First(&anakBebas).Error; err != nil {
		hash, _ := bcrypt.GenerateFromPassword([]byte("123456"), bcrypt.DefaultCost)
		pid := raja.ID
		anakBebas = models.User{
			ParentID:     &pid,
			Username:     "anak_bebas",
			NamaLengkap:  "Ksatria Petualang",
			PasswordHash: string(hash),
			Role:         "ANAK",
			TargetMode:   "BEBAS",
			Jenjang:      "UMUM",
			Kelas:        "SEMUA",
			Stars:        20,
			Diamonds:     10,
			ActiveAvatar: "🦁",
		}
		db.Create(&anakBebas)
		log.Println("[Seeder Dummy] Akun Anak (Mode Bebas) dibuat: anak_bebas / 123456")
	}

	// Contoh Dunia Tambahan
	extraWorld := models.MasterWorld{
		ID:       "kerajaan-perkalian",
		Title:    "Kerajaan Perkalian",
		Subtitle: "Tantangan berhitung cepat & perkalian dasar",
		Emoji:    "⚔️",
		Gradient: "from-rose-400 to-pink-600",
		BadgeBg:  "bg-rose-100 text-rose-800",
		Urutan:   5,
	}
	var wRow models.MasterWorld
	db.Where(models.MasterWorld{ID: extraWorld.ID}).FirstOrCreate(&wRow, extraWorld)

	dummyQuestions := []models.Question{
		// === MODE FORMAL: SD KELAS 2 (untuk akun demo "anak") ===
		{ID: "sd2-mat-1", ModeTema: "FORMAL", Jenjang: "SD", Kelas: "Kelas 2", MataPelajaran: "Matematika", WorldID: "berhitung", Level: 1, Type: "choice", Emoji: "🍎", Prompt: "[SD Kelas 2] Ibu membeli 14 apel dan 12 jeruk. Berapa total buah yang dibeli Ibu?", OptionsJSON: `["24","26","28","30"]`, CorrectIndex: 1, Explanation: "14 + 12 = 26 buah!"},
		{ID: "sd2-mat-2", ModeTema: "FORMAL", Jenjang: "SD", Kelas: "Kelas 2", MataPelajaran: "Matematika", WorldID: "berhitung", Level: 1, Type: "balloon", Emoji: "🎈", Prompt: "[SD Kelas 2] Ketuk balon hasil dari 35 - 15!", OptionsJSON: `["15","20","25","30"]`, CorrectIndex: 1, Explanation: "35 - 15 = 20!"},
		{ID: "sd2-mat-3", ModeTema: "FORMAL", Jenjang: "SD", Kelas: "Kelas 2", MataPelajaran: "Matematika", WorldID: "berhitung", Level: 2, Type: "order", Emoji: "🔢", Prompt: "[SD Kelas 2] Urutkan bilangan berikut dari yang TERKECIL!", OrderItemsJSON: `["125","152","215","251"]`, Explanation: "Urutan dari kecil ke besar: 125, 152, 215, 251!"},
		{ID: "sd2-mat-4", ModeTema: "FORMAL", Jenjang: "SD", Kelas: "Kelas 2", MataPelajaran: "Matematika", WorldID: "kerajaan-perkalian", Level: 1, Type: "match", Emoji: "⚔️", Prompt: "[SD Kelas 2] Pasangkan perkalian dengan hasilnya!", MatchPairsJSON: `[{"left":"2 × 4","right":"8"},{"left":"3 × 3","right":"9"},{"left":"5 × 2","right":"10"}]`, Explanation: "Hebat! Kamu jago perkalian dasar!"},
		{ID: "sd2-mat-5", ModeTema: "FORMAL", Jenjang: "SD", Kelas: "Kelas 2", MataPelajaran: "Matematika", WorldID: "kerajaan-perkalian", Level: 2, Type: "truefalse", Emoji: "✅", Prompt: "[SD Kelas 2] Benar atau Salah: Hasil dari 4 × 5 sama dengan 20.", OptionsJSON: `["Benar","Salah"]`, CorrectIndex: 0, Explanation: "Betul! 4 × 5 = 20."},
		{ID: "sd2-pai-1", ModeTema: "FORMAL", Jenjang: "SD", Kelas: "Kelas 2", MataPelajaran: "PAI / Agama", WorldID: "akhlak", Level: 1, Type: "choice", Emoji: "🕌", Prompt: "[SD Kelas 2] Sholat wajib sehari semalam berjumlah berapa rakaat?", OptionsJSON: `["15 Rakaat","17 Rakaat","19 Rakaat","21 Rakaat"]`, CorrectIndex: 1, Explanation: "Subuh (2) + Dzuhur (4) + Ashar (4) + Maghrib (3) + Isya (4) = 17 rakaat!"},
		{ID: "sd2-bin-1", ModeTema: "FORMAL", Jenjang: "SD", Kelas: "Kelas 2", MataPelajaran: "Bahasa Indonesia", WorldID: "hijaiyah", Level: 1, Type: "multi", Emoji: "✏️", Prompt: "[SD Kelas 2] Pilih dua kalimat yang menggunakan huruf kapital dengan benar!", OptionsJSON: `["Budi pergi ke sekolah.","andi makan siang.","Hari Minggu kami berlibur.","jakarta ibu kota indonesia."]`, CorrectIndicesJSON: `[0,2]`, Explanation: "Nama orang (Budi) dan nama hari (Minggu) serta awal kalimat diawali huruf kapital!"},

		// === MODE FORMAL: JENJANG & KELAS LAIN (untuk uji filter ketat per kelas) ===
		{ID: "tk-a-1", ModeTema: "FORMAL", Jenjang: "TK", Kelas: "TK A", MataPelajaran: "Matematika", WorldID: "berhitung", Level: 1, Type: "choice", Emoji: "🍓🍓🍓", Prompt: "[TK A] Ada berapa buah stroberi?", OptionsJSON: `["2","3","4","5"]`, CorrectIndex: 1, Explanation: "Ada 3 buah stroberi merah!"},
		{ID: "tk-b-1", ModeTema: "FORMAL", Jenjang: "TK", Kelas: "TK B", MataPelajaran: "Bahasa Indonesia", WorldID: "hijaiyah", Level: 1, Type: "balloon", Emoji: "🔤", Prompt: "[TK B] Huruf pertama dari kata BOLA adalah?", OptionsJSON: `["A","B","C","D"]`, CorrectIndex: 1, Explanation: "BOLA diawali huruf B!"},
		{ID: "sd3-mat-1", ModeTema: "FORMAL", Jenjang: "SD", Kelas: "Kelas 3", MataPelajaran: "Matematika", WorldID: "berhitung", Level: 1, Type: "choice", Emoji: "✖️", Prompt: "[SD Kelas 3] Berapakah hasil dari 7 × 8?", OptionsJSON: `["54","56","58","64"]`, CorrectIndex: 1, Explanation: "7 × 8 = 56!"},
		{ID: "sd4-ipa-1", ModeTema: "FORMAL", Jenjang: "SD", Kelas: "Kelas 4", MataPelajaran: "IPA", WorldID: "alam", Level: 1, Type: "balloon", Emoji: "🌿", Prompt: "[SD Kelas 4] Bagian tumbuhan yang menyerap air dari tanah adalah...", OptionsJSON: `["Daun","Akar","Bunga","Batang"]`, CorrectIndex: 1, Explanation: "Akar menyerap air dan mineral dari tanah!"},
		{ID: "smp7-mat-1", ModeTema: "FORMAL", Jenjang: "SMP", Kelas: "Kelas 7", MataPelajaran: "Matematika", WorldID: "berhitung", Level: 1, Type: "choice", Emoji: "📐", Prompt: "[SMP Kelas 7] Jika 3x + 5 = 20, nilai x adalah...", OptionsJSON: `["3","4","5","6"]`, CorrectIndex: 2, Explanation: "3x = 15, maka x = 5!"},
		{ID: "sma10-ing-1", ModeTema: "FORMAL", Jenjang: "SMA", Kelas: "Kelas 10", MataPelajaran: "Bahasa Inggris", WorldID: "hijaiyah", Level: 1, Type: "choice", Emoji: "🇬🇧", Prompt: "[SMA Kelas 10] She ____ to the library every morning.", OptionsJSON: `["go","goes","going","gone"]`, CorrectIndex: 1, Explanation: "Subjek She memakai verb+es → goes."},

		// === MODE BEBAS (UMUM) ===
		{ID: "bebas-1", ModeTema: "BEBAS", Jenjang: "UMUM", Kelas: "SEMUA", MataPelajaran: "Berhitung", WorldID: "berhitung", Level: 1, Type: "balloon", Emoji: "🎈", Prompt: "Ketuk balon hasil dari 2 + 3!", OptionsJSON: `["4","5","6","7"]`, CorrectIndex: 1, Explanation: "2 + 3 = 5!"},
		{ID: "bebas-2", ModeTema: "BEBAS", Jenjang: "UMUM", Kelas: "SEMUA", MataPelajaran: "Alam", WorldID: "alam", Level: 1, Type: "multi", Emoji: "🐋🐱", Prompt: "Mana saja hewan yang termasuk mamalia?", OptionsJSON: `["Kucing","Ayam","Paus","Ikan Lele"]`, CorrectIndicesJSON: `[0,2]`, Explanation: "Kucing dan Paus menyusui anaknya (mamalia)!"},
		{ID: "bebas-3", ModeTema: "BEBAS", Jenjang: "UMUM", Kelas: "SEMUA", MataPelajaran: "Alam", WorldID: "alam", Level: 1, Type: "truefalse", Emoji: "🌞", Prompt: "Benar atau Salah: Matahari terbit dari sebelah timur.", OptionsJSON: `["Benar","Salah"]`, CorrectIndex: 0, Explanation: "Betul! Matahari terbit di timur."},
		{ID: "bebas-4", ModeTema: "BEBAS", Jenjang: "UMUM", Kelas: "SEMUA", MataPelajaran: "Hijaiyah", WorldID: "hijaiyah", Level: 1, Type: "order", Emoji: "📖", Prompt: "Susun 4 huruf hijaiyah pertama secara berurutan!", OrderItemsJSON: `["ا (Alif)","ب (Ba)","ت (Ta)","ث (Tsa)"]`, Explanation: "Betul! Alif, Ba, Ta, Tsa!"},
		{ID: "bebas-5", ModeTema: "BEBAS", Jenjang: "UMUM", Kelas: "SEMUA", MataPelajaran: "PAI / Agama", WorldID: "akhlak", Level: 1, Type: "match", Emoji: "🌟", Prompt: "Cocokkan situasi dengan ucapan yang tepat!", MatchPairsJSON: `[{"left":"Mau makan","right":"Bismillah"},{"left":"Selesai makan","right":"Alhamdulillah"},{"left":"Masuk rumah","right":"Assalamu'alaikum"}]`, Explanation: "Hebat! Anak shalih selalu ingat doa & adab!"},
	}

	for _, q := range dummyQuestions {
		db.Where(models.Question{ID: q.ID}).FirstOrCreate(&q)
	}

	syncUserAndQuestionRelations(db)
	log.Printf("[Seeder Dummy] Akun demo & %d soal dummy siap.\n", len(dummyQuestions))
}

func syncUserAndQuestionRelations(db *gorm.DB) {
	db.Exec(`UPDATE questions q SET jenjang_id = j.id FROM master_jenjang j WHERE q.jenjang = j.kode AND q.jenjang_id IS NULL`)
	db.Exec(`UPDATE questions q SET kelas_id = k.id FROM master_kelas k WHERE q.jenjang_id = k.jenjang_id AND q.kelas = k.nama AND q.kelas_id IS NULL`)
	db.Exec(`UPDATE questions q SET mapel_id = m.id FROM master_mapel m WHERE q.mata_pelajaran = m.nama AND q.mapel_id IS NULL`)
	db.Exec(`UPDATE users u SET jenjang_id = j.id FROM master_jenjang j WHERE u.jenjang = j.kode AND u.jenjang_id IS NULL`)
	db.Exec(`UPDATE users u SET kelas_id = k.id FROM master_kelas k WHERE u.jenjang_id = k.jenjang_id AND u.kelas = k.nama AND u.kelas_id IS NULL`)
	db.Exec(`UPDATE users u SET mapel_fokus_id = m.id FROM master_mapel m WHERE u.mata_pelajaran_fokus = m.nama AND u.mapel_fokus_id IS NULL`)
}

// SeedInitialData dijalankan otomatis saat server API menyala: selalu menjamin data utama tersedia.
// Set env SEED_DUMMY=true jika ingin sekaligus mengisi data dummy saat startup.
func SeedInitialData(db *gorm.DB) {
	SeedUtama(db)
	if strings.EqualFold(strings.TrimSpace(os.Getenv("SEED_DUMMY")), "true") {
		SeedDummy(db)
	}
}
