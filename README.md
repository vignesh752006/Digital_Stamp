# StampCard — Multi-Business Digital Loyalty System

A full-stack MERN (MongoDB, Express, React, Node.js) loyalty stamp card platform with three separate front-end apps and a shared REST API.

---

## Architecture

```
stamp_collection_website/
├── docker-compose.yml        ← Run everything with one command
├── .env.example              ← Copy to .env and fill in secrets
├── server/                   Node.js + Express + MongoDB API
│   ├── Dockerfile
│   └── .dockerignore
├── client-superadmin/        React — Super Admin dashboard
│   ├── Dockerfile
│   ├── nginx.conf
│   └── .dockerignore
├── client-business/          React — Business dashboard
│   ├── Dockerfile
│   ├── nginx.conf
│   └── .dockerignore
└── client-customer/          React PWA — Customer loyalty card (Firebase Auth)
    ├── Dockerfile
    ├── nginx.conf
    └── .dockerignore
```

---

## ─────────────────────────────────────────────────────
## 🐳 RUNNING WITH DOCKER (Recommended)
## ─────────────────────────────────────────────────────

### Prerequisites
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (includes Docker Compose v2)
- A Firebase project for customer authentication

### Step 1 — Copy and fill the environment file

```bash
cp .env.example .env
```

Open `.env` and fill in **every value**:

| Section | Where to get it |
|---------|----------------|
| `JWT_SECRET` | Generate: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `FIREBASE_PROJECT_ID / CLIENT_EMAIL / PRIVATE_KEY` | Firebase Console → Project Settings → Service Accounts → Generate new private key |
| `VITE_FIREBASE_*` | Firebase Console → Project Settings → General → Your Web App → firebaseConfig |
| `EMAIL_*` | Gmail: enable App Passwords. Mailgun/SendGrid: get SMTP credentials |
| `MONGO_URI` | Leave as-is for Docker (auto-overridden to the mongo container). Change to Atlas URI for production |

> **Note:** `VITE_*` variables are baked into the JavaScript bundle **at build time** by Vite — they cannot be changed after the image is built. If you change them, run `docker compose build` again.

### Step 2 — Start the full stack

```bash
docker compose up --build
```

This will:
1. Pull `mongo:7` and `nginx:alpine` base images
2. Build the server image (Node.js)
3. Build all three client images (Node.js build → nginx serve)
4. Start all 5 containers on the `stampcard-net` bridge network

First build takes ~3–5 minutes (downloading images + npm installs). Subsequent builds are fast because Docker caches the `npm install` layer.

### Step 3 — Seed the Super Admin account (first time only)

While the containers are running, open a new terminal:

```bash
docker compose exec server node seed.js
```

Or run it outside Docker (see native dev instructions below).

### Step 4 — Access the apps

| App | URL | Credentials |
|-----|-----|-------------|
| **Super Admin** | http://localhost:3001 | Email + password from seed |
| **Business Dashboard** | http://localhost:3002 | Email + password issued by Super Admin |
| **Customer PWA** | http://localhost:3003 | Google Sign-In or Email Link (Firebase) |
| **API server** | http://localhost:5000/api/health | — |
| **MongoDB** | localhost:27017 | Connect with MongoDB Compass |

### Useful Docker commands

```bash
# Start in background (detached)
docker compose up -d --build

# View logs for a specific service
docker compose logs -f server
docker compose logs -f client-business

# Rebuild only one service after code changes
docker compose build client-business
docker compose up -d client-business

# Stop all containers (data volume preserved)
docker compose down

# Stop AND delete all data (MongoDB volume removed!)
docker compose down -v

# Open a shell inside the running server container
docker compose exec server sh

# Run seed script inside the container
docker compose exec server node seed.js
```

---

## ─────────────────────────────────────────────────────
## 💻 RUNNING NATIVELY (Active Development)
## ─────────────────────────────────────────────────────

For fast iteration (no Docker rebuild on code changes), run MongoDB in Docker but everything else natively with hot-reload.

### Step 1 — Start only MongoDB in Docker

```bash
docker compose up mongo -d
```

MongoDB is now available at `mongodb://localhost:27017`.

### Step 2 — Set up individual .env files

```bash
cp server/.env.example            server/.env
cp client-superadmin/.env.example client-superadmin/.env
cp client-business/.env.example   client-business/.env
cp client-customer/.env.example   client-customer/.env
```

In `server/.env`, set:
```
MONGO_URI=mongodb://localhost:27017/loyaltydb
```

In `client-business/.env`:
```
VITE_API_BASE_URL=http://localhost:5000
VITE_CUSTOMER_APP_URL=http://localhost:5175
```

In `client-customer/.env`, fill in all `VITE_FIREBASE_*` values from the Firebase Console.

### Step 3 — Install dependencies

```bash
cd server            && npm install && cd ..
cd client-superadmin && npm install && cd ..
cd client-business   && npm install && cd ..
cd client-customer   && npm install && cd ..
```

### Step 4 — Seed the Super Admin (first time)

```bash
cd server && npm run seed
```

### Step 5 — Run everything with hot-reload

Open **4 terminals**:

```bash
# Terminal 1 — API (hot-reload via nodemon)
cd server && npm run dev               # http://localhost:5000

# Terminal 2 — Super Admin
cd client-superadmin && npm run dev    # http://localhost:5173

# Terminal 3 — Business Dashboard
cd client-business && npm run dev      # http://localhost:5174

# Terminal 4 — Customer PWA
cd client-customer && npm run dev      # http://localhost:5175
```

### Native port map

| App | URL |
|-----|-----|
| API server | http://localhost:5000 |
| Super Admin | http://localhost:5173 |
| Business Dashboard | http://localhost:5174 |
| Customer PWA | http://localhost:5175 |

---

## ─────────────────────────────────────────────────────
## 🚀 PRODUCTION DEPLOYMENT
## ─────────────────────────────────────────────────────

### Option A — Fully Dockerized (VPS / Cloud VM)

Deploy `docker-compose.yml` to any server with Docker installed:

```bash
# On the server — update MONGO_URI to Atlas, set all real secrets in .env
docker compose up -d --build
```

Use a reverse proxy (nginx or Caddy) on the host to serve everything on port 443 with SSL.

### Option B — Recommended split hosting

| Component | Service | Notes |
|-----------|---------|-------|
| **Database** | [MongoDB Atlas](https://cloud.mongodb.com/) | Free M0 cluster; change `MONGO_URI` to Atlas connection string |
| **API Server** | [Render](https://render.com/) or [Railway](https://railway.app/) | Root dir: `server`, build: `npm install`, start: `node index.js` |
| **Super Admin** | [Vercel](https://vercel.com/) | Root: `client-superadmin`, output: `dist`, set `VITE_API_BASE_URL` in env |
| **Business app** | [Vercel](https://vercel.com/) | Root: `client-business`, output: `dist`, set both VITE vars |
| **Customer PWA** | [Vercel](https://vercel.com/) | Root: `client-customer`, output: `dist`, set all `VITE_FIREBASE_*` vars |

#### Switching from Docker MongoDB to Atlas

Just change `MONGO_URI` in your `.env` (or Render env dashboard):
```
MONGO_URI=mongodb+srv://user:password@cluster.mongodb.net/loyaltydb?retryWrites=true&w=majority
```
Everything else stays the same — no code changes required.

#### After deploying, update CORS

In your server `.env` (or Render dashboard), update:
```
CLIENT_SUPERADMIN_URL=https://admin.yourdomain.com
CLIENT_BUSINESS_URL=https://business.yourdomain.com
CLIENT_CUSTOMER_URL=https://app.yourdomain.com
```

Also update `VITE_API_BASE_URL` in each Vercel project to your Render/Railway server URL.

---

## Environment Variables Reference

### Server (`server/.env`)

| Variable | Required | Description |
|----------|----------|-------------|
| `MONGO_URI` | ✅ | MongoDB connection string |
| `JWT_SECRET` | ✅ | Random ≥48 char string for JWT signing |
| `JWT_EXPIRES_IN` | ❌ | JWT expiry (default: `7d`) |
| `PORT` | ❌ | API port (default: `5000`) |
| `CLIENT_SUPERADMIN_URL` | ✅ | CORS origin for super admin app |
| `CLIENT_BUSINESS_URL` | ✅ | CORS origin for business app |
| `CLIENT_CUSTOMER_URL` | ✅ | CORS origin for customer PWA |
| `FIREBASE_PROJECT_ID` | ✅ | Firebase Admin SDK |
| `FIREBASE_CLIENT_EMAIL` | ✅ | Firebase Admin SDK |
| `FIREBASE_PRIVATE_KEY` | ✅ | Firebase Admin SDK (wrap in `"..."`) |
| `EMAIL_HOST` | ❌ | SMTP host (leave blank to disable email) |
| `EMAIL_PORT` | ❌ | SMTP port |
| `EMAIL_SECURE` | ❌ | `true` for TLS port 465 |
| `EMAIL_USER` | ❌ | SMTP username |
| `EMAIL_PASS` | ❌ | SMTP password / App Password |
| `EMAIL_FROM_NAME` | ❌ | Sender display name |
| `SEED_ADMIN_EMAIL` | Seed | Super admin email |
| `SEED_ADMIN_PASSWORD` | Seed | Super admin password |

### Root `.env` (Docker build args for clients)

| Variable | Used by | Description |
|----------|---------|-------------|
| `VITE_API_BASE_URL` | All 3 clients | API URL as seen from the browser |
| `VITE_CUSTOMER_APP_URL` | Business app | QR code base URL |
| `VITE_APP_URL` | Customer PWA | Firebase email-link redirect URL |
| `VITE_FIREBASE_API_KEY` | Customer PWA | Firebase Web SDK |
| `VITE_FIREBASE_AUTH_DOMAIN` | Customer PWA | Firebase Web SDK |
| `VITE_FIREBASE_PROJECT_ID` | Customer PWA | Firebase Web SDK |
| `VITE_FIREBASE_STORAGE_BUCKET` | Customer PWA | Firebase Web SDK |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Customer PWA | Firebase Web SDK |
| `VITE_FIREBASE_APP_ID` | Customer PWA | Firebase Web SDK |

---

## Feature Summary

### Super Admin (`/client-superadmin` → port 3001)
- Login, create/edit/activate businesses, platform reports

### Business Dashboard (`/client-business` → port 3002)
- Login, dashboard stats, customer list, add stamps, redeem rewards, staff PINs, reports, notifications, QR code, settings

### Customer PWA (`/client-customer` → port 3003)
- Firebase Auth (Google / Email Link), scan QR to join, live stamp cards (10s polling)

---

## Security Notes

- All business-scoped queries filter by `businessId` from the **JWT** — no cross-business data leakage.
- Staff PINs are bcrypt-hashed (12 rounds), never stored in plaintext.
- `FIREBASE_PRIVATE_KEY` is server-side only — never sent to any browser.
- `VITE_FIREBASE_*` client keys are public by design (Firebase Auth rules secure the data).
- Set `JWT_SECRET` to ≥ 48 random bytes. Rotating it invalidates all active sessions.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Database | MongoDB 7 + Mongoose |
| API | Node.js 20, Express, JWT, bcrypt, Multer, Nodemailer, Firebase Admin |
| Auth (customers) | Firebase Authentication |
| Auth (business/admin) | JWT |
| Customer PWA | React 18, Vite, Firebase SDK, Axios |
| Business Dashboard | React 18, Vite, Axios, Recharts, qrcode.react |
| Super Admin | React 18, Vite, Axios |
| Containerisation | Docker, Docker Compose, nginx:alpine |
