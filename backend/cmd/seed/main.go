package main

import (
	"flag"
	"fmt"
	"log"
	"os"
	"strings"

	"game-belajar-anak/backend/internal/database"
	"game-belajar-anak/backend/internal/models"

	"github.com/joho/godotenv"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
)

func getEnv(key, fallback string) string {
	if v := strings.TrimSpace(os.Getenv(key)); v != "" {
		return v
	}
	return fallback
}

func main() {
	mode := flag.String("mode", "all", "Pilih seeder: utama | dummy | all | none")
	reset := flag.Bool("reset", false, "Hapus seluruh data database sebelum seeding")
	flag.Parse()

	_ = godotenv.Load()
	dsn := fmt.Sprintf(
		"host=%s user=%s password=%s dbname=%s port=%s sslmode=%s TimeZone=Asia/Jakarta",
		getEnv("DB_HOST", "localhost"),
		getEnv("DB_USER", "user_game"),
		getEnv("DB_PASSWORD", "game_pintar_2026"),
		getEnv("DB_NAME", "game_belajar"),
		getEnv("DB_PORT", "5432"),
		getEnv("DB_SSLMODE", "disable"),
	)

	db, err := gorm.Open(postgres.Open(dsn), &gorm.Config{})
	if err != nil {
		log.Fatalf("Gagal koneksi database: %v", err)
	}

	if err := db.AutoMigrate(
		&models.MasterJenjang{},
		&models.MasterKelas{},
		&models.MasterMapel{},
		&models.MasterWorld{},
		&models.User{},
		&models.Question{},
		&models.RewardLog{},
	); err != nil {
		log.Fatalf("Gagal AutoMigrate: %v", err)
	}

	if *reset {
		if err := database.ResetAllData(db); err != nil {
			log.Fatalf("Gagal menghapus data: %v", err)
		}
		log.Println("Seluruh data berhasil dihapus.")
	}

	switch strings.ToLower(strings.TrimSpace(*mode)) {
	case "utama":
		database.SeedUtama(db)
	case "dummy":
		database.SeedDummy(db)
	case "all":
		database.SeedUtama(db)
		database.SeedDummy(db)
	case "none":
		log.Println("Selesai tanpa seeding (database kosong).")
	default:
		log.Fatalf("Mode seeder tidak dikenal: %s (gunakan: utama | dummy | all | none)", *mode)
	}
}

