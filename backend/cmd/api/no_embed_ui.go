//go:build !embed_ui

package main

import "github.com/gin-gonic/gin"

func setupStaticUI(_ *gin.Engine) {
	// Pada mode API terpisah (development), frontend dilayani oleh Vite dev server.
}

