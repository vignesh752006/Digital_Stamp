# ─────────────────────────────────────────────────────────────────────────────
# Super Admin client Dockerfile
# Stage 1 (build): Vite build with Node — bakes VITE_* build args into JS bundle
# Stage 2 (serve): nginx:alpine — serves the static dist/ folder
# ─────────────────────────────────────────────────────────────────────────────

# ── Stage 1: build ────────────────────────────────────────────────────────────
FROM node:20-alpine AS build

WORKDIR /app

# Cache npm install layer separately
COPY package.json package-lock.json ./
RUN npm ci

# ── Bake env vars into the bundle at build time ───────────────────────────────
# Vite replaces import.meta.env.VITE_* at build time, NOT runtime.
# These ARGs must be passed via docker-compose build.args.
ARG VITE_API_BASE_URL=http://localhost:5000
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL

COPY . .
RUN npm run build

# ── Stage 2: serve with nginx ─────────────────────────────────────────────────
FROM nginx:alpine AS final

# Remove default nginx page
RUN rm -rf /usr/share/nginx/html/*

# Copy Vite build output
COPY --from=build /app/dist /usr/share/nginx/html

# SPA routing config (try_files → index.html)
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
