# ─────────────────────────────────────────────────────────────────────────────
# Server Dockerfile
# Produces a lean production image that runs the Express API with Node.js.
#
# Two logical stages:
#   deps  — installs only production dependencies (layer-cached separately)
#   final — copies source + production node_modules, starts the server
#
# For local DEVELOPMENT (code-hot-reload without rebuilding):
#   Use `docker compose up mongo` to run only MongoDB in Docker, then
#   run the server natively with `npm run dev`.  See docker-compose.yml comments.
# ─────────────────────────────────────────────────────────────────────────────

# ── Stage 1: install production deps ─────────────────────────────────────────
FROM node:20-alpine AS deps

WORKDIR /app

# Copy manifests first — this layer is cached until package*.json change
COPY package.json package-lock.json ./

# --omit=dev keeps the image lean (no nodemon, etc.)
RUN npm ci --omit=dev

# ── Stage 2: production runtime ───────────────────────────────────────────────
FROM node:20-alpine AS final

# Non-root user for security
RUN addgroup -S appgroup && adduser -S appuser -G appgroup

WORKDIR /app

# Bring in production node_modules from the deps stage
COPY --from=deps /app/node_modules ./node_modules

# Copy application source (node_modules excluded via .dockerignore)
COPY . .

# Ensure the uploads directory exists and is writable
RUN mkdir -p uploads/logos && chown -R appuser:appgroup /app

USER appuser

# Expose the default port (override via PORT env var)
EXPOSE 5000

# Health-check so docker compose knows when the server is ready
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=3 \
  CMD wget -qO- http://localhost:5000/api/health || exit 1

CMD ["node", "index.js"]
