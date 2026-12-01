//go:build embed_ui

package main

import (
	"embed"
	"io/fs"
	"net/http"
	"path"
	"strings"

	"github.com/gin-gonic/gin"
)

//go:embed all:frontend_dist
var embeddedUI embed.FS

func setupStaticUI(r *gin.Engine) {
	distFS, err := fs.Sub(embeddedUI, "frontend_dist")
	if err != nil {
		return
	}

	fileServer := http.FileServer(http.FS(distFS))
	indexHTML, _ := fs.ReadFile(distFS, "index.html")

	r.NoRoute(func(c *gin.Context) {
		reqPath := c.Request.URL.Path
		if strings.HasPrefix(reqPath, "/api/") {
			c.JSON(http.StatusNotFound, gin.H{"success": false, "message": "Endpoint tidak ditemukan"})
			return
		}

		cleanPath := strings.TrimPrefix(path.Clean(reqPath), "/")
		if cleanPath != "" && cleanPath != "." {
			if info, statErr := fs.Stat(distFS, cleanPath); statErr == nil && !info.IsDir() {
				fileServer.ServeHTTP(c.Writer, c.Request)
				return
			}
		}

		if len(indexHTML) > 0 {
			c.Data(http.StatusOK, "text/html; charset=utf-8", indexHTML)
			return
		}
		fileServer.ServeHTTP(c.Writer, c.Request)
	})
}

