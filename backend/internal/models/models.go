package models

import "time"

type MasterJenjang struct {
	ID     int64  `gorm:"primaryKey;autoIncrement" json:"id"`
	Kode   string `gorm:"size:20;uniqueIndex;not null" json:"kode"` // UMUM, TK, SD, SMP, SMA
	Nama   string `gorm:"size:80;not null" json:"nama"`
	Urutan int    `gorm:"default:0" json:"urutan"`
}

func (MasterJenjang) TableName() string { return "master_jenjang" }

type MasterKelas struct {
	ID        int64          `gorm:"primaryKey;autoIncrement" json:"id"`
	JenjangID int64          `gorm:"not null;index" json:"jenjang_id"`
	Jenjang   *MasterJenjang `gorm:"foreignKey:JenjangID;constraint:OnUpdate:CASCADE,OnDelete:CASCADE;" json:"-"`
	Nama      string         `gorm:"size:40;not null" json:"nama"` // TK A, Kelas 1..12, SEMUA
	Urutan    int            `gorm:"default:0" json:"urutan"`
}

func (MasterKelas) TableName() string { return "master_kelas" }

type MasterMapel struct {
	ID       int64  `gorm:"primaryKey;autoIncrement" json:"id"`
	Nama     string `gorm:"size:80;uniqueIndex;not null" json:"nama"`
	Ikon     string `gorm:"size:20;default:'📘'" json:"ikon"`
	IsFormal bool   `gorm:"default:true" json:"is_formal"`
}

func (MasterMapel) TableName() string { return "master_mapel" }

type MasterWorld struct {
	ID       string `gorm:"primaryKey;size:50" json:"id"`
	Title    string `gorm:"size:100;not null" json:"title"`
	Subtitle string `gorm:"size:200" json:"subtitle"`
	Emoji    string `gorm:"size:20;default:'🏰'" json:"emoji"`
	Gradient string `gorm:"size:120;default:'from-sky-400 to-blue-600'" json:"gradient"`
	BadgeBg  string `gorm:"size:100;default:'bg-sky-100 text-sky-800'" json:"badge_bg"`
	Urutan   int    `gorm:"default:0" json:"urutan"`
}

func (MasterWorld) TableName() string { return "master_worlds" }

type User struct {
	ID                 int64          `gorm:"primaryKey;autoIncrement" json:"id"`
	ParentID           *int64         `gorm:"index" json:"parent_id"`
	Username           string         `gorm:"size:50;uniqueIndex;not null" json:"username"`
	NamaLengkap        string         `gorm:"size:120;not null" json:"nama_lengkap"`
	PasswordHash       string         `gorm:"size:255;not null" json:"-"`
	Role               string         `gorm:"size:20;not null;default:'ANAK'" json:"role"` // ANAK, ORANG_TUA, GURU
	TargetMode         string         `gorm:"size:20;default:'BEBAS'" json:"target_mode"` // FORMAL, BEBAS
	JenjangID          *int64         `gorm:"index" json:"jenjang_id"`
	JenjangRef         *MasterJenjang `gorm:"foreignKey:JenjangID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"-"`
	Jenjang            string         `gorm:"size:20;default:'UMUM'" json:"jenjang"` // TK, SD, SMP, SMA, UMUM
	KelasID            *int64         `gorm:"index" json:"kelas_id"`
	KelasRef           *MasterKelas   `gorm:"foreignKey:KelasID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"-"`
	Kelas              string         `gorm:"size:20;default:'SEMUA'" json:"kelas"` // SEMUA, TK A, TK B, Kelas 1..12
	MapelFokusID       *int64         `gorm:"index" json:"mapel_fokus_id"`
	MapelFokusRef      *MasterMapel   `gorm:"foreignKey:MapelFokusID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"-"`
	MataPelajaranFokus string         `gorm:"size:100;default:''" json:"mata_pelajaran_fokus"`
	Stars              int       `gorm:"default:20" json:"stars"`
	Diamonds           int       `gorm:"default:0" json:"diamonds"`
	DiamondRateRp      int       `gorm:"default:500" json:"diamond_rate_rp"`
	BestStreak         int       `gorm:"default:0" json:"best_streak"`
	ActiveAvatar       string    `gorm:"size:20;default:'🦊'" json:"active_avatar"`
	PetID              string    `gorm:"size:30;default:'cat'" json:"pet_id"`
	PetXP              int       `gorm:"default:0" json:"pet_xp"`
	CompletedLevels    string    `gorm:"type:text;default:'[]'" json:"completed_levels"`
	LevelStars         string    `gorm:"type:text;default:'{}'" json:"level_stars"`
	ClaimedChests      string    `gorm:"type:text;default:'[]'" json:"claimed_chests"`
	UnlockedStickers   string    `gorm:"type:text;default:'[]'" json:"unlocked_stickers"`
	CreatedAt          time.Time `json:"created_at"`
	UpdatedAt          time.Time `json:"updated_at"`
}

type Question struct {
	ID             string         `gorm:"primaryKey;size:64" json:"id"`
	ModeTema       string         `gorm:"size:20;not null;default:'BEBAS';index" json:"mode_tema"`     // FORMAL, BEBAS
	JenjangID      *int64         `gorm:"index" json:"jenjang_id"`
	JenjangRef     *MasterJenjang `gorm:"foreignKey:JenjangID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"-"`
	Jenjang        string         `gorm:"size:20;not null;default:'UMUM';index" json:"jenjang"`        // TK, SD, SMP, SMA, UMUM
	KelasID        *int64         `gorm:"index" json:"kelas_id"`
	KelasRef       *MasterKelas   `gorm:"foreignKey:KelasID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"-"`
	Kelas          string         `gorm:"size:20;not null;default:'SEMUA';index" json:"kelas"`         // SEMUA, TK A, TK B, Kelas 1..12
	MapelID        *int64         `gorm:"index" json:"mapel_id"`
	MapelRef       *MasterMapel   `gorm:"foreignKey:MapelID;constraint:OnUpdate:CASCADE,OnDelete:SET NULL;" json:"-"`
	MataPelajaran  string         `gorm:"size:60;not null;default:'Umum';index" json:"mata_pelajaran"` // Matematika, IPA, Bahasa Indonesia, PAI, dll
	WorldID        string    `gorm:"size:50;not null;index" json:"world_id"`
	Level          int       `gorm:"not null;default:1;index" json:"level"`
	Type           string    `gorm:"size:20;not null;default:'choice'" json:"type"` // choice, balloon, order, match
	Emoji          string    `gorm:"size:40;default:'🎯'" json:"emoji"`
	Prompt         string    `gorm:"type:text;not null" json:"prompt"`
	OptionsJSON        string `gorm:"type:text;default:'[]'" json:"options_json"`
	CorrectIndex       int    `gorm:"default:0" json:"correct_index"`
	CorrectIndicesJSON string `gorm:"type:text;default:'[]'" json:"correct_indices_json"`
	OrderItemsJSON     string `gorm:"type:text;default:'[]'" json:"order_items_json"`
	MatchPairsJSON string    `gorm:"type:text;default:'[]'" json:"match_pairs_json"`
	Explanation    string    `gorm:"type:text" json:"explanation"`
	CreatedBy      *int64    `gorm:"index" json:"created_by"`
	CreatedAt      time.Time `json:"created_at"`
	UpdatedAt      time.Time `json:"updated_at"`
}

type RewardLog struct {
	ID        int64     `gorm:"primaryKey;autoIncrement" json:"id"`
	UserID    int64     `gorm:"not null;index" json:"user_id"`
	UserName  string    `gorm:"-" json:"user_name,omitempty"`
	ParentID  *int64    `gorm:"index" json:"parent_id"`
	Diamonds  int       `gorm:"not null" json:"diamonds"`
	AmountRp  int       `gorm:"not null" json:"amount_rp"`
	Status    string    `gorm:"size:20;not null;default:'PENDING';index" json:"status"` // PENDING, APPROVED, REJECTED
	Note      string    `gorm:"size:255" json:"note"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

// StudyLog menyimpan riwayat sesi belajar/bermain anak per ronde untuk pemantauan orang tua.
type StudyLog struct {
	ID             int64     `gorm:"primaryKey;autoIncrement" json:"id"`
	UserID         int64     `gorm:"not null;index" json:"user_id"`
	Mode           string    `gorm:"size:30;not null;default:'level'" json:"mode"`
	WorldID        string    `gorm:"size:50;index" json:"world_id"`
	MataPelajaran  string    `gorm:"size:60;index" json:"mata_pelajaran"`
	Level          int       `gorm:"not null;default:1" json:"level"`
	TotalQuestions int       `gorm:"not null;default:0" json:"total_questions"`
	CorrectCount   int       `gorm:"not null;default:0" json:"correct_count"`
	IslandStars    int       `gorm:"not null;default:0" json:"island_stars"`
	StarsEarned    int       `gorm:"not null;default:0" json:"stars_earned"`
	DiamondsEarned int       `gorm:"not null;default:0" json:"diamonds_earned"`
	CreatedAt      time.Time `gorm:"index" json:"created_at"`
}
