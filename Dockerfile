# =====================================================================
# Stage 1: Build Frontend (React + Vite)
# =====================================================================
FROM node:22-alpine AS frontend-builder
WORKDIR /src/frontend
COPY package*.json ./
RUN npm ci
COPY index.html tsconfig*.json vite.config.ts ./
COPY public/ ./public/
COPY src/ ./src/
RUN npm run build

# =====================================================================
# Stage 2: Build Backend Go Binary + Embed Frontend UI
# =====================================================================
FROM golang:1.26-alpine AS backend-builder
WORKDIR /src/backend
COPY backend/go.mod backend/go.sum ./
RUN go mod download
COPY backend/ ./
COPY --from=frontend-builder /src/frontend/dist ./cmd/api/frontend_dist
RUN CGO_ENABLED=0 GOOS=linux go build -tags embed_ui -ldflags="-s -w" -o /out/game-server ./cmd/api \
 && CGO_ENABLED=0 GOOS=linux go build -ldflags="-s -w" -o /out/game-seed ./cmd/seed

# =====================================================================
# Stage 3: Minimal Production Runtime
# =====================================================================
FROM alpine:3.21
RUN apk add --no-cache ca-certificates tzdata
ENV TZ=Asia/Jakarta

WORKDIR /app
COPY --from=backend-builder /out/game-server /app/game-server
COPY --from=backend-builder /out/game-seed /app/game-seed

EXPOSE 8085
CMD ["/app/game-server"]

