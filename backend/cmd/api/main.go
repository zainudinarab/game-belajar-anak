package main

import (
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
	"sort"
	"strconv"
	"strings"
	"time"

	"game-belajar-anak/backend/internal/database"
	"game-belajar-anak/backend/internal/models"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
	"github.com/joho/godotenv"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
)

func getEnv(key, fallback string) string {
	if v := strings.TrimSpace(os.Getenv(key)); v != "" {
		return v
	}
	return fallback
}

func isManagerRole(role string) bool {
	return role == "ORANG_TUA" || role == "GURU" || role == "SUPERADMIN"
}

type subjectReportStat struct {
	MataPelajaran  string `json:"mata_pelajaran"`
	Sessions       int    `json:"sessions"`
	TotalQuestions int    `json:"total_questions"`
	CorrectCount   int    `json:"correct_count"`
	Accuracy       int    `json:"accuracy"`
	StarsEarned    int    `json:"stars_earned"`
}

type worldStarStat struct {
	WorldID        string `json:"world_id"`
	IslandsCleared int    `json:"islands_cleared"`
	ThreeStars     int    `json:"three_stars"`
	TwoStars       int    `json:"two_stars"`
	TotalStars     int    `json:"total_stars"`
}

func loadAccessibleChild(c *gin.Context, db *gorm.DB, childID int64) (*models.User, bool) {
	role := c.GetString("role")
	uid := c.GetInt64("user_id")
	if !isManagerRole(role) {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "Hanya Raja (Orang Tua/Guru) yang dapat memantau anak"})
		return nil, false
	}
	var child models.User
	if err := db.First(&child, childID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "Data anak tidak ditemukan"})
		return nil, false
	}
	if role != "SUPERADMIN" && (child.ParentID == nil || *child.ParentID != uid) {
		c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "Anda tidak berhak memantau akun anak ini"})
		return nil, false
	}
	return &child, true
}

func buildChildReport(db *gorm.DB, child *models.User) gin.H {
	levelStarsMap := map[string]int{}
	if strings.TrimSpace(child.LevelStars) != "" {
		_ = json.Unmarshal([]byte(child.LevelStars), &levelStarsMap)
	}
	completedLevels := []string{}
	if strings.TrimSpace(child.CompletedLevels) != "" {
		_ = json.Unmarshal([]byte(child.CompletedLevels), &completedLevels)
	}

	threeStarIslands := 0
	twoStarIslands := 0
	totalIslandStars := 0
	worldAgg := map[string]*worldStarStat{}
	ensureWorld := func(worldID string) *worldStarStat {
		if worldID == "" {
			worldID = "umum"
		}
		if w, ok := worldAgg[worldID]; ok {
			return w
		}
		w := &worldStarStat{WorldID: worldID}
		worldAgg[worldID] = w
		return w
	}

	seenKeys := map[string]bool{}
	for key, stars := range levelStarsMap {
		seenKeys[key] = true
		if stars >= 3 {
			threeStarIslands++
		} else if stars == 2 {
			twoStarIslands++
		}
		totalIslandStars += stars
		worldID := key
		if idx := strings.LastIndex(key, "-"); idx > 0 {
			worldID = key[:idx]
		}
		w := ensureWorld(worldID)
		w.IslandsCleared++
		w.TotalStars += stars
		if stars >= 3 {
			w.ThreeStars++
		} else if stars == 2 {
			w.TwoStars++
		}
	}
	for _, key := range completedLevels {
		if seenKeys[key] {
			continue
		}
		seenKeys[key] = true
		worldID := key
		if idx := strings.LastIndex(key, "-"); idx > 0 {
			worldID = key[:idx]
		}
		w := ensureWorld(worldID)
		w.IslandsCleared++
	}

	worldStars := make([]worldStarStat, 0, len(worldAgg))
	for _, w := range worldAgg {
		worldStars = append(worldStars, *w)
	}
	sort.Slice(worldStars, func(i, j int) bool {
		return worldStars[i].WorldID < worldStars[j].WorldID
	})

	var logs []models.StudyLog
	db.Where("user_id = ?", child.ID).Order("id DESC").Find(&logs)

	totalQuestions := 0
	totalCorrect := 0
	subjectAgg := map[string]*subjectReportStat{}
	for _, item := range logs {
		totalQuestions += item.TotalQuestions
		totalCorrect += item.CorrectCount
		subj := strings.TrimSpace(item.MataPelajaran)
		if subj == "" {
			subj = "Umum"
		}
		st, ok := subjectAgg[subj]
		if !ok {
			st = &subjectReportStat{MataPelajaran: subj}
			subjectAgg[subj] = st
		}
		st.Sessions++
		st.TotalQuestions += item.TotalQuestions
		st.CorrectCount += item.CorrectCount
		st.StarsEarned += item.StarsEarned
	}

	subjectStats := make([]subjectReportStat, 0, len(subjectAgg))
	weakSubjects := make([]subjectReportStat, 0)
	for _, st := range subjectAgg {
		if st.TotalQuestions > 0 {
			st.Accuracy = (st.CorrectCount*100 + st.TotalQuestions/2) / st.TotalQuestions
		}
		subjectStats = append(subjectStats, *st)
		if st.TotalQuestions > 0 && st.Accuracy < 75 {
			weakSubjects = append(weakSubjects, *st)
		}
	}
	sort.Slice(subjectStats, func(i, j int) bool {
		if subjectStats[i].TotalQuestions != subjectStats[j].TotalQuestions {
			return subjectStats[i].TotalQuestions > subjectStats[j].TotalQuestions
		}
		return subjectStats[i].MataPelajaran < subjectStats[j].MataPelajaran
	})
	sort.Slice(weakSubjects, func(i, j int) bool {
		return weakSubjects[i].Accuracy < weakSubjects[j].Accuracy
	})
	if len(weakSubjects) > 5 {
		weakSubjects = weakSubjects[:5]
	}

	overallAccuracy := 0
	if totalQuestions > 0 {
		overallAccuracy = (totalCorrect*100 + totalQuestions/2) / totalQuestions
	}

	var lastPlayedAt *time.Time
	if len(logs) > 0 {
		t := logs[0].CreatedAt
		lastPlayedAt = &t
	}

	recentLogs := logs
	if len(recentLogs) > 20 {
		recentLogs = logs[:20]
	}

	return gin.H{
		"child": child,
		"summary": gin.H{
			"total_sessions":        len(logs),
			"total_questions":       totalQuestions,
			"total_correct":         totalCorrect,
			"overall_accuracy":      overallAccuracy,
			"total_islands_cleared": len(seenKeys),
			"three_star_islands":    threeStarIslands,
			"two_star_islands":      twoStarIslands,
			"total_island_stars":    totalIslandStars,
			"last_played_at":        lastPlayedAt,
		},
		"subject_stats": subjectStats,
		"weak_subjects": weakSubjects,
		"world_stars":   worldStars,
		"recent_logs":   recentLogs,
	}
}

func validateFormalQuestionClass(modeTema, kelas string) error {
	if strings.EqualFold(strings.TrimSpace(modeTema), "FORMAL") {
		k := strings.TrimSpace(kelas)
		if k == "" || strings.EqualFold(k, "SEMUA") {
			return fmt.Errorf("mode FORMAL wajib menyertakan kelas spesifik (bukan kosong atau SEMUA)")
		}
	}
	return nil
}

func normalizeAndLinkQuestion(db *gorm.DB, req *models.Question, uid int64) {
	if req.Type == "" {
		req.Type = "choice"
	}
	if req.WorldID == "" {
		req.WorldID = "berhitung"
	}
	if req.Level <= 0 {
		req.Level = 1
	}
	if req.Emoji == "" {
		req.Emoji = "🎯"
	}
	if req.ModeTema == "" {
		req.ModeTema = "BEBAS"
	}
	if req.Jenjang == "" {
		req.Jenjang = "UMUM"
	}
	if strings.TrimSpace(req.Kelas) == "" {
		req.Kelas = "SEMUA"
	}
	if req.MataPelajaran == "" {
		req.MataPelajaran = "Umum"
	}
	if req.OptionsJSON == "" {
		req.OptionsJSON = "[]"
	}
	if req.CorrectIndicesJSON == "" {
		req.CorrectIndicesJSON = "[]"
	}
	if req.OrderItemsJSON == "" {
		req.OrderItemsJSON = "[]"
	}
	if req.MatchPairsJSON == "" {
		req.MatchPairsJSON = "[]"
	}
	if req.Explanation == "" {
		req.Explanation = "Jawaban benar! Hebat!"
	}
	var mj models.MasterJenjang
	if err := db.Where("kode = ?", req.Jenjang).First(&mj).Error; err == nil {
		req.JenjangID = &mj.ID
		var mk models.MasterKelas
		if err := db.Where("jenjang_id = ? AND nama = ?", mj.ID, req.Kelas).First(&mk).Error; err == nil {
			req.KelasID = &mk.ID
		}
	}
	var mm models.MasterMapel
	if err := db.Where("nama = ?", req.MataPelajaran).First(&mm).Error; err == nil {
		req.MapelID = &mm.ID
	}
	req.CreatedBy = &uid
}

type importQuestionItem struct {
	ID                 string              `json:"id"`
	ModeTema           string              `json:"mode_tema"`
	Jenjang            string              `json:"jenjang"`
	Kelas              string              `json:"kelas"`
	MataPelajaran      string              `json:"mata_pelajaran"`
	WorldID            string              `json:"world_id"`
	Level              int                 `json:"level"`
	Type               string              `json:"type"`
	Emoji              string              `json:"emoji"`
	Prompt             string              `json:"prompt"`
	Options            []string            `json:"options"`
	OptionsJSON        string              `json:"options_json"`
	CorrectIndex       int                 `json:"correct_index"`
	CorrectIndices     []int               `json:"correct_indices"`
	CorrectIndicesJSON string              `json:"correct_indices_json"`
	OrderItems         []string            `json:"order_items"`
	OrderItemsJSON     string              `json:"order_items_json"`
	MatchPairs         []map[string]string `json:"match_pairs"`
	MatchPairsJSON     string              `json:"match_pairs_json"`
	Explanation        string              `json:"explanation"`
}

func main() {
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
		&models.StudyLog{},
	); err != nil {
		log.Fatalf("Gagal AutoMigrate: %v", err)
	}
	database.SeedInitialData(db)

	jwtSecret := []byte(getEnv("JWT_SECRET", "rahasia-game-belajar-anak-2026"))
	r := gin.Default()

	r.Use(func(c *gin.Context) {
		c.Header("Access-Control-Allow-Origin", "*")
		c.Header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
		c.Header("Access-Control-Allow-Headers", "Origin, Content-Type, Authorization")
		if c.Request.Method == http.MethodOptions {
			c.AbortWithStatus(http.StatusNoContent)
			return
		}
		c.Next()
	})

	authMiddleware := func(c *gin.Context) {
		hdr := c.GetHeader("Authorization")
		if !strings.HasPrefix(hdr, "Bearer ") {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"success": false, "message": "Token wajib disertakan"})
			return
		}
		tokenStr := strings.TrimPrefix(hdr, "Bearer ")
		token, err := jwt.Parse(tokenStr, func(t *jwt.Token) (any, error) {
			return jwtSecret, nil
		})
		if err != nil || !token.Valid {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"success": false, "message": "Token tidak valid"})
			return
		}
		claims, ok := token.Claims.(jwt.MapClaims)
		if !ok {
			c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"success": false, "message": "Token claims tidak valid"})
			return
		}
		uidFloat, _ := claims["user_id"].(float64)
		roleStr, _ := claims["role"].(string)
		c.Set("user_id", int64(uidFloat))
		c.Set("role", roleStr)
		c.Next()
	}

	signToken := func(u models.User) (string, error) {
		t := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.MapClaims{
			"user_id": u.ID,
			"role":    u.Role,
			"exp":     time.Now().Add(7 * 24 * time.Hour).Unix(),
		})
		return t.SignedString(jwtSecret)
	}

	v1 := r.Group("/api/v1")
	{
		v1.GET("/health", func(c *gin.Context) {
			c.JSON(http.StatusOK, gin.H{"success": true, "message": "OK"})
		})

		// === AUTH ===
		v1.POST("/auth/register", func(c *gin.Context) {
			var req struct {
				Username    string `json:"username" binding:"required"`
				NamaLengkap string `json:"nama_lengkap" binding:"required"`
				Password    string `json:"password" binding:"required,min=4"`
				Role        string `json:"role"`
			}
			if err := c.ShouldBindJSON(&req); err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Data pendaftaran tidak valid"})
				return
			}
			role := strings.ToUpper(strings.TrimSpace(req.Role))
			if !isManagerRole(role) {
				role = "ANAK"
			}
			uname := strings.ToLower(strings.TrimSpace(req.Username))
			var exists int64
			db.Model(&models.User{}).Where("username = ?", uname).Count(&exists)
			if exists > 0 {
				c.JSON(http.StatusConflict, gin.H{"success": false, "message": "Username sudah digunakan"})
				return
			}
			hash, _ := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
			avatar := "🦊"
			if role == "ORANG_TUA" {
				avatar = "👑"
			}
			u := models.User{
				Username:     uname,
				NamaLengkap:  strings.TrimSpace(req.NamaLengkap),
				PasswordHash: string(hash),
				Role:         role,
				TargetMode:   "BEBAS",
				Jenjang:      "UMUM",
				Stars:        20,
				ActiveAvatar: avatar,
			}
			if err := db.Create(&u).Error; err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Gagal mendaftar"})
				return
			}
			tok, _ := signToken(u)
			c.JSON(http.StatusCreated, gin.H{"success": true, "data": gin.H{"token": tok, "user": u}})
		})

		v1.POST("/auth/login", func(c *gin.Context) {
			var req struct {
				Username string `json:"username" binding:"required"`
				Password string `json:"password" binding:"required"`
			}
			if err := c.ShouldBindJSON(&req); err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Username & password wajib diisi"})
				return
			}
			var u models.User
			if err := db.Where("username = ?", strings.ToLower(strings.TrimSpace(req.Username))).First(&u).Error; err != nil {
				c.JSON(http.StatusUnauthorized, gin.H{"success": false, "message": "Username atau password salah"})
				return
			}
			if err := bcrypt.CompareHashAndPassword([]byte(u.PasswordHash), []byte(req.Password)); err != nil {
				c.JSON(http.StatusUnauthorized, gin.H{"success": false, "message": "Username atau password salah"})
				return
			}
			tok, _ := signToken(u)
			c.JSON(http.StatusOK, gin.H{"success": true, "data": gin.H{"token": tok, "user": u}})
		})

		v1.GET("/auth/me", authMiddleware, func(c *gin.Context) {
			uid := c.GetInt64("user_id")
			var u models.User
			if err := db.First(&u, uid).Error; err != nil {
				c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "User tidak ditemukan"})
				return
			}
			c.JSON(http.StatusOK, gin.H{"success": true, "data": u})
		})

		// === PLAYER PROGRESS ===
		v1.PUT("/player/progress", authMiddleware, func(c *gin.Context) {
			uid := c.GetInt64("user_id")
			var req struct {
				Stars            int    `json:"stars"`
				Diamonds         int    `json:"diamonds"`
				DiamondRateRp    int    `json:"diamond_rate_rp"`
				BestStreak       int    `json:"best_streak"`
				ActiveAvatar     string `json:"active_avatar"`
				PetID            string `json:"pet_id"`
				PetXP            int    `json:"pet_xp"`
				CompletedLevels  string `json:"completed_levels"`
				LevelStars       string `json:"level_stars"`
				ClaimedChests    string `json:"claimed_chests"`
				UnlockedStickers string `json:"unlocked_stickers"`
			}
			if err := c.ShouldBindJSON(&req); err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": err.Error()})
				return
			}
			updates := map[string]any{
				"stars":             req.Stars,
				"diamonds":          req.Diamonds,
				"diamond_rate_rp":   req.DiamondRateRp,
				"best_streak":       req.BestStreak,
				"active_avatar":     req.ActiveAvatar,
				"pet_id":            req.PetID,
				"pet_xp":            req.PetXP,
				"completed_levels":  req.CompletedLevels,
				"claimed_chests":    req.ClaimedChests,
				"unlocked_stickers": req.UnlockedStickers,
			}
			if strings.TrimSpace(req.LevelStars) != "" {
				updates["level_stars"] = req.LevelStars
			}
			if err := db.Model(&models.User{}).Where("id = ?", uid).Updates(updates).Error; err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Gagal menyimpan progres"})
				return
			}
			c.JSON(http.StatusOK, gin.H{"success": true, "message": "Progres tersimpan"})
		})

		v1.POST("/player/study-logs", authMiddleware, func(c *gin.Context) {
			uid := c.GetInt64("user_id")
			var req struct {
				Mode           string `json:"mode"`
				WorldID        string `json:"world_id"`
				MataPelajaran  string `json:"mata_pelajaran"`
				Level          int    `json:"level"`
				TotalQuestions int    `json:"total_questions"`
				CorrectCount   int    `json:"correct_count"`
				IslandStars    int    `json:"island_stars"`
				StarsEarned    int    `json:"stars_earned"`
				DiamondsEarned int    `json:"diamonds_earned"`
			}
			if err := c.ShouldBindJSON(&req); err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Data sesi belajar tidak valid"})
				return
			}
			if req.TotalQuestions < 0 || req.CorrectCount < 0 {
				c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Jumlah soal dan benar tidak boleh negatif"})
				return
			}
			mode := strings.TrimSpace(req.Mode)
			if mode == "" {
				mode = "level"
			}
			mapel := strings.TrimSpace(req.MataPelajaran)
			if mapel == "" {
				mapel = "Umum"
			}
			islandStars := req.IslandStars
			if islandStars < 0 {
				islandStars = 0
			} else if islandStars > 3 {
				islandStars = 3
			}
			correctCount := req.CorrectCount
			if req.TotalQuestions > 0 && correctCount > req.TotalQuestions {
				correctCount = req.TotalQuestions
			}
			entry := models.StudyLog{
				UserID:         uid,
				Mode:           mode,
				WorldID:        strings.TrimSpace(req.WorldID),
				MataPelajaran:  mapel,
				Level:          req.Level,
				TotalQuestions: req.TotalQuestions,
				CorrectCount:   correctCount,
				IslandStars:    islandStars,
				StarsEarned:    req.StarsEarned,
				DiamondsEarned: req.DiamondsEarned,
			}
			if err := db.Create(&entry).Error; err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Gagal mencatat sesi belajar"})
				return
			}
			c.JSON(http.StatusCreated, gin.H{"success": true, "data": entry})
		})

		// === SUPERADMIN: KELOLA SEMUA AKUN ===
		v1.GET("/admin/users", authMiddleware, func(c *gin.Context) {
			if c.GetString("role") != "SUPERADMIN" {
				c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "Khusus Superadmin"})
				return
			}
			var users []models.User
			db.Order("id ASC").Find(&users)
			var totalQuestions int64
			var totalRewards int64
			db.Model(&models.Question{}).Count(&totalQuestions)
			db.Model(&models.RewardLog{}).Count(&totalRewards)
			c.JSON(http.StatusOK, gin.H{
				"success": true,
				"data": gin.H{
					"users":           users,
					"total_questions": totalQuestions,
					"total_rewards":   totalRewards,
				},
			})
		})

		v1.POST("/admin/users", authMiddleware, func(c *gin.Context) {
			if c.GetString("role") != "SUPERADMIN" {
				c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "Khusus Superadmin"})
				return
			}
			var req struct {
				Username    string `json:"username" binding:"required"`
				NamaLengkap string `json:"nama_lengkap" binding:"required"`
				Password    string `json:"password" binding:"required,min=4"`
				Role        string `json:"role" binding:"required"`
				ParentID    *int64 `json:"parent_id"`
			}
			if err := c.ShouldBindJSON(&req); err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Data akun tidak valid"})
				return
			}
			uname := strings.ToLower(strings.TrimSpace(req.Username))
			var exists int64
			db.Model(&models.User{}).Where("username = ?", uname).Count(&exists)
			if exists > 0 {
				c.JSON(http.StatusConflict, gin.H{"success": false, "message": "Username sudah dipakai"})
				return
			}
			role := strings.ToUpper(strings.TrimSpace(req.Role))
			if role != "SUPERADMIN" && role != "ORANG_TUA" && role != "GURU" && role != "ANAK" {
				role = "ANAK"
			}
			avatar := "🦊"
			if role == "SUPERADMIN" {
				avatar = "⚡"
			} else if role == "ORANG_TUA" || role == "GURU" {
				avatar = "👑"
			}
			hash, _ := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
			u := models.User{
				ParentID:      req.ParentID,
				Username:      uname,
				NamaLengkap:   strings.TrimSpace(req.NamaLengkap),
				PasswordHash:  string(hash),
				Role:          role,
				TargetMode:    "BEBAS",
				Jenjang:       "UMUM",
				Kelas:         "SEMUA",
				DiamondRateRp: 500,
				Stars:         20,
				ActiveAvatar:  avatar,
			}
			if err := db.Create(&u).Error; err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Gagal membuat akun"})
				return
			}
			c.JSON(http.StatusCreated, gin.H{"success": true, "data": u})
		})

		v1.DELETE("/admin/users/:id", authMiddleware, func(c *gin.Context) {
			if c.GetString("role") != "SUPERADMIN" {
				c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "Khusus Superadmin"})
				return
			}
			uid := c.GetInt64("user_id")
			targetID, err := strconv.ParseInt(c.Param("id"), 10, 64)
			if err != nil || targetID == uid {
				c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Tidak bisa menghapus akun sendiri"})
				return
			}
			db.Delete(&models.User{}, targetID)
			c.JSON(http.StatusOK, gin.H{"success": true, "message": "Akun dihapus"})
		})

		// === KINGDOM / SINGGASANA RAJA (ORANG TUA) ===
		v1.GET("/kingdom/children", authMiddleware, func(c *gin.Context) {
			uid := c.GetInt64("user_id")
			role := c.GetString("role")
			if !isManagerRole(role) {
				c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "Hanya Raja (Orang Tua/Guru) yang dapat mengakses"})
				return
			}
			var children []models.User
			if role == "SUPERADMIN" {
				db.Where("role = ?", "ANAK").Order("id ASC").Find(&children)
			} else {
				db.Where("parent_id = ?", uid).Order("id ASC").Find(&children)
			}

			childIDs := make([]int64, 0, len(children))
			childNames := make(map[int64]string, len(children))
			for _, ch := range children {
				childIDs = append(childIDs, ch.ID)
				childNames[ch.ID] = ch.NamaLengkap
			}

			var rewardLogs []models.RewardLog
			if len(childIDs) > 0 {
				db.Where("user_id IN ?", childIDs).Order("id DESC").Find(&rewardLogs)
				for i := range rewardLogs {
					rewardLogs[i].UserName = childNames[rewardLogs[i].UserID]
				}
			}

			c.JSON(http.StatusOK, gin.H{
				"success": true,
				"data": gin.H{
					"children":    children,
					"reward_logs": rewardLogs,
				},
			})
		})

		v1.GET("/kingdom/children/:id/report", authMiddleware, func(c *gin.Context) {
			childID, err := strconv.ParseInt(c.Param("id"), 10, 64)
			if err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ID anak tidak valid"})
				return
			}
			child, ok := loadAccessibleChild(c, db, childID)
			if !ok {
				return
			}
			c.JSON(http.StatusOK, gin.H{
				"success": true,
				"data":    buildChildReport(db, child),
			})
		})

		v1.POST("/kingdom/children", authMiddleware, func(c *gin.Context) {
			uid := c.GetInt64("user_id")
			role := c.GetString("role")
			if !isManagerRole(role) {
				c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "Hanya Raja yang dapat membuat akun anak"})
				return
			}
			var req struct {
				Username           string `json:"username" binding:"required"`
				NamaLengkap        string `json:"nama_lengkap" binding:"required"`
				Password           string `json:"password" binding:"required,min=4"`
				TargetMode         string `json:"target_mode"`
				Jenjang            string `json:"jenjang"`
				Kelas              string `json:"kelas"`
				MataPelajaranFokus string `json:"mata_pelajaran_fokus"`
				DiamondRateRp      int    `json:"diamond_rate_rp"`
			}
			if err := c.ShouldBindJSON(&req); err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Data akun anak tidak valid"})
				return
			}
			uname := strings.ToLower(strings.TrimSpace(req.Username))
			var exists int64
			db.Model(&models.User{}).Where("username = ?", uname).Count(&exists)
			if exists > 0 {
				c.JSON(http.StatusConflict, gin.H{"success": false, "message": "Username sudah dipakai"})
				return
			}
			mode := strings.ToUpper(strings.TrimSpace(req.TargetMode))
			if mode != "FORMAL" {
				mode = "BEBAS"
			}
			jenjang := strings.ToUpper(strings.TrimSpace(req.Jenjang))
			if jenjang == "" {
				if mode == "FORMAL" {
					jenjang = "SD"
				} else {
					jenjang = "UMUM"
				}
			}
			kelas := strings.TrimSpace(req.Kelas)
			if kelas == "" || mode != "FORMAL" {
				kelas = "SEMUA"
			}
			rate := req.DiamondRateRp
			if rate <= 0 {
				rate = 500
			}
			hash, _ := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
			pid := uid
			child := models.User{
				ParentID:           &pid,
				Username:           uname,
				NamaLengkap:        strings.TrimSpace(req.NamaLengkap),
				PasswordHash:       string(hash),
				Role:               "ANAK",
				TargetMode:         mode,
				Jenjang:            jenjang,
				Kelas:              kelas,
				MataPelajaranFokus: strings.TrimSpace(req.MataPelajaranFokus),
				DiamondRateRp:      rate,
				Stars:              20,
				ActiveAvatar:       "🦊",
			}
			if err := db.Create(&child).Error; err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Gagal membuat akun anak"})
				return
			}
			c.JSON(http.StatusCreated, gin.H{"success": true, "data": child})
		})

		v1.PUT("/kingdom/children/:id/config", authMiddleware, func(c *gin.Context) {
			uid := c.GetInt64("user_id")
			role := c.GetString("role")
			if !isManagerRole(role) {
				c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "Akses ditolak"})
				return
			}
			childID, err := strconv.ParseInt(c.Param("id"), 10, 64)
			if err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ID anak tidak valid"})
				return
			}
			var req struct {
				TargetMode         string `json:"target_mode"`
				Jenjang            string `json:"jenjang"`
				Kelas              string `json:"kelas"`
				MataPelajaranFokus string `json:"mata_pelajaran_fokus"`
				DiamondRateRp      int    `json:"diamond_rate_rp"`
			}
			if err := c.ShouldBindJSON(&req); err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": err.Error()})
				return
			}
			mode := strings.ToUpper(strings.TrimSpace(req.TargetMode))
			if mode != "FORMAL" {
				mode = "BEBAS"
			}
			jenjang := strings.ToUpper(strings.TrimSpace(req.Jenjang))
			if jenjang == "" {
				jenjang = "UMUM"
			}
			kelas := strings.TrimSpace(req.Kelas)
			if kelas == "" || mode != "FORMAL" {
				kelas = "SEMUA"
			}
			updates := map[string]any{
				"target_mode":          mode,
				"jenjang":              jenjang,
				"kelas":                kelas,
				"mata_pelajaran_fokus": strings.TrimSpace(req.MataPelajaranFokus),
			}
			if req.DiamondRateRp >= 0 {
				updates["diamond_rate_rp"] = req.DiamondRateRp
			}
			qUpdate := db.Model(&models.User{}).Where("id = ?", childID)
			if role != "SUPERADMIN" {
				qUpdate = qUpdate.Where("parent_id = ?", uid)
			}
			if err := qUpdate.Updates(updates).Error; err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Gagal memperbarui aturan anak"})
				return
			}
			c.JSON(http.StatusOK, gin.H{"success": true, "message": "Aturan belajar anak diperbarui"})
		})

		// === MASTER KURIKULUM (RELASIONAL) ===
		v1.GET("/master/curriculum", func(c *gin.Context) {
			var jenjang []models.MasterJenjang
			var kelas []models.MasterKelas
			var mapel []models.MasterMapel
			var worlds []models.MasterWorld
			db.Order("urutan ASC, id ASC").Find(&jenjang)
			db.Order("jenjang_id ASC, urutan ASC, id ASC").Find(&kelas)
			db.Order("is_formal DESC, nama ASC").Find(&mapel)
			db.Order("urutan ASC, title ASC").Find(&worlds)
			c.JSON(http.StatusOK, gin.H{
				"success": true,
				"data": gin.H{
					"jenjang": jenjang,
					"kelas":   kelas,
					"mapel":   mapel,
					"worlds":  worlds,
				},
			})
		})

		v1.POST("/master/worlds", authMiddleware, func(c *gin.Context) {
			if c.GetString("role") != "SUPERADMIN" {
				c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "Khusus Superadmin"})
				return
			}
			var req struct {
				ID       string `json:"id"`
				Title    string `json:"title" binding:"required"`
				Subtitle string `json:"subtitle"`
				Emoji    string `json:"emoji"`
				Gradient string `json:"gradient"`
				BadgeBg  string `json:"badge_bg"`
				Urutan   int    `json:"urutan"`
			}
			if err := c.ShouldBindJSON(&req); err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Nama Dunia / Kerajaan wajib diisi"})
				return
			}
			slug := strings.ToLower(strings.TrimSpace(req.ID))
			if slug == "" {
				slug = strings.ToLower(strings.TrimSpace(req.Title))
			}
			slug = strings.Map(func(r rune) rune {
				if (r >= 'a' && r <= 'z') || (r >= '0' && r <= '9') {
					return r
				}
				if r == ' ' || r == '-' || r == '_' {
					return '-'
				}
				return -1
			}, slug)
			slug = strings.Trim(slug, "-")
			if slug == "" {
				slug = fmt.Sprintf("world-%d", time.Now().Unix())
			}
			emoji := strings.TrimSpace(req.Emoji)
			if emoji == "" {
				emoji = "🏰"
			}
			grad := strings.TrimSpace(req.Gradient)
			if grad == "" {
				grad = "from-indigo-400 to-purple-600"
			}
			badge := strings.TrimSpace(req.BadgeBg)
			if badge == "" {
				badge = "bg-indigo-100 text-indigo-800"
			}
			row := models.MasterWorld{
				ID:       slug,
				Title:    strings.TrimSpace(req.Title),
				Subtitle: strings.TrimSpace(req.Subtitle),
				Emoji:    emoji,
				Gradient: grad,
				BadgeBg:  badge,
				Urutan:   req.Urutan,
			}
			if err := db.Create(&row).Error; err != nil {
				c.JSON(http.StatusConflict, gin.H{"success": false, "message": "Kode Dunia sudah ada"})
				return
			}
			c.JSON(http.StatusCreated, gin.H{"success": true, "data": row})
		})

		v1.DELETE("/master/worlds/:id", authMiddleware, func(c *gin.Context) {
			if c.GetString("role") != "SUPERADMIN" {
				c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "Khusus Superadmin"})
				return
			}
			id := c.Param("id")
			if err := db.Delete(&models.MasterWorld{}, "id = ?", id).Error; err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Gagal menghapus dunia"})
				return
			}
			c.JSON(http.StatusOK, gin.H{"success": true, "message": "Dunia dihapus"})
		})

		v1.POST("/master/jenjang", authMiddleware, func(c *gin.Context) {
			if c.GetString("role") != "SUPERADMIN" {
				c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "Khusus Superadmin"})
				return
			}
			var req struct {
				Kode string `json:"kode" binding:"required"`
				Nama string `json:"nama" binding:"required"`
			}
			if err := c.ShouldBindJSON(&req); err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Kode & Nama jenjang wajib diisi"})
				return
			}
			row := models.MasterJenjang{
				Kode: strings.ToUpper(strings.TrimSpace(req.Kode)),
				Nama: strings.TrimSpace(req.Nama),
			}
			if err := db.Create(&row).Error; err != nil {
				c.JSON(http.StatusConflict, gin.H{"success": false, "message": "Kode jenjang sudah ada"})
				return
			}
			c.JSON(http.StatusCreated, gin.H{"success": true, "data": row})
		})

		v1.POST("/master/kelas", authMiddleware, func(c *gin.Context) {
			if c.GetString("role") != "SUPERADMIN" {
				c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "Khusus Superadmin"})
				return
			}
			var req struct {
				JenjangID int64  `json:"jenjang_id" binding:"required"`
				Nama      string `json:"nama" binding:"required"`
			}
			if err := c.ShouldBindJSON(&req); err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Jenjang & Nama kelas wajib diisi"})
				return
			}
			row := models.MasterKelas{
				JenjangID: req.JenjangID,
				Nama:      strings.TrimSpace(req.Nama),
			}
			if err := db.Create(&row).Error; err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Gagal menambah kelas"})
				return
			}
			c.JSON(http.StatusCreated, gin.H{"success": true, "data": row})
		})

		v1.POST("/master/mapel", authMiddleware, func(c *gin.Context) {
			if c.GetString("role") != "SUPERADMIN" {
				c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "Khusus Superadmin"})
				return
			}
			var req struct {
				Nama     string `json:"nama" binding:"required"`
				Ikon     string `json:"ikon"`
				IsFormal bool   `json:"is_formal"`
			}
			if err := c.ShouldBindJSON(&req); err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Nama mata pelajaran wajib diisi"})
				return
			}
			ikon := strings.TrimSpace(req.Ikon)
			if ikon == "" {
				ikon = "📘"
			}
			row := models.MasterMapel{
				Nama:     strings.TrimSpace(req.Nama),
				Ikon:     ikon,
				IsFormal: req.IsFormal,
			}
			if err := db.Create(&row).Error; err != nil {
				c.JSON(http.StatusConflict, gin.H{"success": false, "message": "Mata pelajaran sudah ada"})
				return
			}
			c.JSON(http.StatusCreated, gin.H{"success": true, "data": row})
		})

		// === BANK SOAL ===
		v1.GET("/questions", func(c *gin.Context) {
			q := db.Model(&models.Question{})
			if mode := strings.ToUpper(strings.TrimSpace(c.Query("mode_tema"))); mode != "" && mode != "ALL" {
				q = q.Where("mode_tema = ?", mode)
			}
			if jenjang := strings.ToUpper(strings.TrimSpace(c.Query("jenjang"))); jenjang != "" && jenjang != "ALL" {
				q = q.Where("jenjang = ?", jenjang)
			}
			if kelas := strings.TrimSpace(c.Query("kelas")); kelas != "" && kelas != "ALL" && kelas != "SEMUA" {
				q = q.Where("kelas = ? OR kelas = ?", kelas, "SEMUA")
			}
			if mapel := strings.TrimSpace(c.Query("mata_pelajaran")); mapel != "" && mapel != "ALL" {
				q = q.Where("mata_pelajaran = ?", mapel)
			}
			var list []models.Question
			if err := q.Order("mode_tema ASC, jenjang ASC, world_id ASC, level ASC, created_at ASC").Find(&list).Error; err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Gagal memuat soal"})
				return
			}
			c.JSON(http.StatusOK, gin.H{"success": true, "data": list})
		})

		v1.POST("/questions", authMiddleware, func(c *gin.Context) {
			if c.GetString("role") != "SUPERADMIN" {
				c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "Hanya Superadmin yang dapat menambah soal"})
				return
			}
			uid := c.GetInt64("user_id")
			var req models.Question
			if err := c.ShouldBindJSON(&req); err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Format soal tidak valid"})
				return
			}
			if req.ID == "" {
				req.ID = fmt.Sprintf("q-%d", time.Now().UnixNano())
			}
			if err := validateFormalQuestionClass(req.ModeTema, req.Kelas); err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Soal " + err.Error()})
				return
			}
			normalizeAndLinkQuestion(db, &req, uid)
			if err := db.Create(&req).Error; err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Gagal menyimpan soal"})
				return
			}
			c.JSON(http.StatusCreated, gin.H{"success": true, "data": req})
		})

		v1.POST("/questions/import", authMiddleware, func(c *gin.Context) {
			if c.GetString("role") != "SUPERADMIN" {
				c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "Hanya Superadmin yang dapat mengimpor soal"})
				return
			}
			uid := c.GetInt64("user_id")
			raw, err := c.GetRawData()
			if err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Gagal membaca payload JSON"})
				return
			}

			var items []importQuestionItem
			trimmed := strings.TrimSpace(string(raw))
			if strings.HasPrefix(trimmed, "[") {
				if err := json.Unmarshal(raw, &items); err != nil {
					c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Format array JSON tidak valid"})
					return
				}
			} else {
				var wrapper struct {
					Questions []importQuestionItem `json:"questions"`
				}
				if err := json.Unmarshal(raw, &wrapper); err != nil || len(wrapper.Questions) == 0 {
					c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Gunakan array JSON [...] atau objek {\"questions\": [...]}"})
					return
				}
				items = wrapper.Questions
			}

			if len(items) == 0 {
				c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Daftar soal kosong"})
				return
			}
			for idx, item := range items {
				if err := validateFormalQuestionClass(item.ModeTema, item.Kelas); err != nil {
					c.JSON(http.StatusBadRequest, gin.H{
						"success": false,
						"message": fmt.Sprintf("Soal #%d: %s", idx+1, err.Error()),
					})
					return
				}
			}

			var imported []models.Question
			createdCount := 0
			updatedCount := 0
			skippedCount := 0

			err = db.Transaction(func(tx *gorm.DB) error {
				baseNano := time.Now().UnixNano()
				for idx, item := range items {
					prompt := strings.TrimSpace(item.Prompt)
					if prompt == "" {
						skippedCount++
						continue
					}

					optJSON := item.OptionsJSON
					if len(item.Options) > 0 {
						if b, mErr := json.Marshal(item.Options); mErr == nil {
							optJSON = string(b)
						}
					}
					if item.Type == "truefalse" && (optJSON == "" || optJSON == "[]") {
						optJSON = `["Benar","Salah"]`
					}

					correctIndicesJSON := item.CorrectIndicesJSON
					if len(item.CorrectIndices) > 0 {
						if b, mErr := json.Marshal(item.CorrectIndices); mErr == nil {
							correctIndicesJSON = string(b)
						}
					}

					orderJSON := item.OrderItemsJSON
					if len(item.OrderItems) > 0 {
						if b, mErr := json.Marshal(item.OrderItems); mErr == nil {
							orderJSON = string(b)
						}
					}

					matchJSON := item.MatchPairsJSON
					if len(item.MatchPairs) > 0 {
						if b, mErr := json.Marshal(item.MatchPairs); mErr == nil {
							matchJSON = string(b)
						}
					}

					qid := strings.TrimSpace(item.ID)
					if qid == "" {
						qid = fmt.Sprintf("imp-%d-%d", baseNano, idx)
					}

					q := models.Question{
						ID:                 qid,
						ModeTema:           strings.TrimSpace(item.ModeTema),
						Jenjang:            strings.TrimSpace(item.Jenjang),
						Kelas:              strings.TrimSpace(item.Kelas),
						MataPelajaran:      strings.TrimSpace(item.MataPelajaran),
						WorldID:            strings.TrimSpace(item.WorldID),
						Level:              item.Level,
						Type:               strings.TrimSpace(item.Type),
						Emoji:              strings.TrimSpace(item.Emoji),
						Prompt:             prompt,
						OptionsJSON:        optJSON,
						CorrectIndex:       item.CorrectIndex,
						CorrectIndicesJSON: correctIndicesJSON,
						OrderItemsJSON:     orderJSON,
						MatchPairsJSON:     matchJSON,
						Explanation:        strings.TrimSpace(item.Explanation),
					}
					normalizeAndLinkQuestion(tx, &q, uid)

					var existing models.Question
					if tx.Where("id = ?", q.ID).First(&existing).Error == nil {
						if err := tx.Save(&q).Error; err != nil {
							return err
						}
						updatedCount++
					} else {
						if err := tx.Create(&q).Error; err != nil {
							return err
						}
						createdCount++
					}
					imported = append(imported, q)
				}
				return nil
			})
			if err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Gagal menyimpan soal impor ke database"})
				return
			}

			c.JSON(http.StatusCreated, gin.H{
				"success": true,
				"data": gin.H{
					"imported":  len(imported),
					"created":   createdCount,
					"updated":   updatedCount,
					"skipped":   skippedCount,
					"questions": imported,
				},
			})
		})

		v1.PUT("/questions/:id", authMiddleware, func(c *gin.Context) {
			if c.GetString("role") != "SUPERADMIN" {
				c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "Hanya Superadmin yang dapat mengubah soal"})
				return
			}
			id := c.Param("id")
			var existing models.Question
			if err := db.Where("id = ?", id).First(&existing).Error; err != nil {
				c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "Soal tidak ditemukan"})
				return
			}
			var req models.Question
			if err := c.ShouldBindJSON(&req); err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Format soal tidak valid"})
				return
			}
			if err := validateFormalQuestionClass(req.ModeTema, req.Kelas); err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Soal " + err.Error()})
				return
			}
			uid := c.GetInt64("user_id")
			req.ID = existing.ID
			req.CreatedAt = existing.CreatedAt
			normalizeAndLinkQuestion(db, &req, uid)
			if err := db.Save(&req).Error; err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Gagal memperbarui soal"})
				return
			}
			c.JSON(http.StatusOK, gin.H{"success": true, "data": req})
		})

		v1.DELETE("/questions/:id", authMiddleware, func(c *gin.Context) {
			if c.GetString("role") != "SUPERADMIN" {
				c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "Hanya Superadmin yang dapat menghapus soal"})
				return
			}
			id := c.Param("id")
			if err := db.Delete(&models.Question{}, "id = ?", id).Error; err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Gagal menghapus soal"})
				return
			}
			c.JSON(http.StatusOK, gin.H{"success": true, "message": "Soal dihapus"})
		})

		// === REWARDS (PENGAJUAN ANAK -> PERSETUJUAN RAJA) ===
		v1.GET("/rewards", authMiddleware, func(c *gin.Context) {
			uid := c.GetInt64("user_id")
			var logs []models.RewardLog
			db.Where("user_id = ?", uid).Order("id DESC").Find(&logs)
			c.JSON(http.StatusOK, gin.H{"success": true, "data": logs})
		})

		// Anak mengajukan tukar berlian ke Raja (status: PENDING)
		v1.POST("/rewards/request", authMiddleware, func(c *gin.Context) {
			uid := c.GetInt64("user_id")
			var req struct {
				Diamonds int    `json:"diamonds" binding:"required,min=1"`
				Note     string `json:"note"`
			}
			if err := c.ShouldBindJSON(&req); err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Jumlah berlian tidak valid"})
				return
			}
			var u models.User
			if err := db.First(&u, uid).Error; err != nil {
				c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "User tidak ditemukan"})
				return
			}
			if u.Diamonds < req.Diamonds {
				c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Berlian tidak mencukupi"})
				return
			}
			amount := req.Diamonds * u.DiamondRateRp
			note := strings.TrimSpace(req.Note)
			if note == "" {
				note = "Pengajuan tukar berlian ke Raja"
			}
			logEntry := models.RewardLog{
				UserID:   uid,
				ParentID: u.ParentID,
				Diamonds: req.Diamonds,
				AmountRp: amount,
				Status:   "PENDING",
				Note:     note,
			}
			err := db.Transaction(func(tx *gorm.DB) error {
				if err := tx.Model(&models.User{}).Where("id = ?", uid).Update("diamonds", u.Diamonds-req.Diamonds).Error; err != nil {
					return err
				}
				return tx.Create(&logEntry).Error
			})
			if err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Gagal mengajukan penukaran"})
				return
			}
			c.JSON(http.StatusCreated, gin.H{"success": true, "data": logEntry})
		})

		// Raja menyetujui pengajuan anak (status: APPROVED)
		v1.POST("/rewards/:id/approve", authMiddleware, func(c *gin.Context) {
			uid := c.GetInt64("user_id")
			role := c.GetString("role")
			if !isManagerRole(role) {
				c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "Hanya Raja yang dapat menyetujui hadiah"})
				return
			}
			id, err := strconv.ParseInt(c.Param("id"), 10, 64)
			if err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ID tidak valid"})
				return
			}
			var logEntry models.RewardLog
			if err := db.First(&logEntry, id).Error; err != nil {
				c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "Pengajuan tidak ditemukan"})
				return
			}
			if logEntry.Status != "PENDING" {
				c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Pengajuan sudah diproses sebelumnya"})
				return
			}
			db.Model(&logEntry).Updates(map[string]any{"status": "APPROVED", "parent_id": uid})
			c.JSON(http.StatusOK, gin.H{"success": true, "message": "Hadiah disetujui!"})
		})

		// Raja menolak pengajuan -> berlian dikembalikan ke anak
		v1.POST("/rewards/:id/reject", authMiddleware, func(c *gin.Context) {
			uid := c.GetInt64("user_id")
			role := c.GetString("role")
			if !isManagerRole(role) {
				c.JSON(http.StatusForbidden, gin.H{"success": false, "message": "Hanya Raja yang dapat menolak pengajuan"})
				return
			}
			id, err := strconv.ParseInt(c.Param("id"), 10, 64)
			if err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "ID tidak valid"})
				return
			}
			var logEntry models.RewardLog
			if err := db.First(&logEntry, id).Error; err != nil {
				c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "Pengajuan tidak ditemukan"})
				return
			}
			if logEntry.Status != "PENDING" {
				c.JSON(http.StatusBadRequest, gin.H{"success": false, "message": "Pengajuan sudah diproses sebelumnya"})
				return
			}
			err = db.Transaction(func(tx *gorm.DB) error {
				if err := tx.Model(&models.User{}).Where("id = ?", logEntry.UserID).
					Update("diamonds", gorm.Expr("diamonds + ?", logEntry.Diamonds)).Error; err != nil {
					return err
				}
				return tx.Model(&logEntry).Updates(map[string]any{"status": "REJECTED", "parent_id": uid}).Error
			})
			if err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": "Gagal menolak pengajuan"})
				return
			}
			c.JSON(http.StatusOK, gin.H{"success": true, "message": "Pengajuan ditolak dan berlian dikembalikan ke anak"})
		})
	}

	port := getEnv("APP_PORT", "8085")
	setupStaticUI(r)
	log.Printf("Game Belajar Anak API berjalan di http://localhost:%s", port)
	if err := r.Run(":" + port); err != nil {
		log.Fatal(err)
	}
}
