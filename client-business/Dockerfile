# ─────────────────────────────────────────────────────────────────────────────
# Business Dashboard Dockerfile
# ─────────────────────────────────────────────────────────────────────────────

FROM node:20-alpine AS build

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

# ── Build args (baked into bundle by Vite at build time) ──────────────────────
ARG VITE_API_BASE_URL=http://localhost:5000
ARG VITE_CUSTOMER_APP_URL=http://localhost:3003

ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
ENV VITE_CUSTOMER_APP_URL=$VITE_CUSTOMER_APP_URL

COPY . .
RUN npm run build

# ── Serve stage ───────────────────────────────────────────────────────────────
FROM nginx:alpine AS final

RUN rm -rf /usr/share/nginx/html/*

COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
