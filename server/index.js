require('dotenv').config();
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');

const superadminRoutes         = require('./routes/superadmin');
const businessRoutes           = require('./routes/businesses');
const customerRoutes           = require('./routes/customer');
const businessAuthRoutes       = require('./routes/businessAuth');
const businessStaffRoutes      = require('./routes/businessStaff');
const businessOpsRoutes        = require('./routes/businessOperations');
const businessNotifRoutes      = require('./routes/businessNotifications');
const businessReportsRoutes    = require('./routes/businessReports');

const app = express();
const PORT = process.env.PORT || 5000;

// ── Ensure uploads directory exists ─────────────────────────────────────────
const uploadDir = path.join(__dirname, process.env.UPLOAD_DIR || 'uploads/logos');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// ── CORS ─────────────────────────────────────────────────────────────────────
const allowedOrigins = [
  process.env.CLIENT_SUPERADMIN_URL,
  process.env.CLIENT_CUSTOMER_URL,
  process.env.CLIENT_BUSINESS_URL,
  process.env.CLIENT_SUPERADMIN_URL_LAN,
  process.env.CLIENT_CUSTOMER_URL_LAN,
  process.env.CLIENT_BUSINESS_URL_LAN,
]
  .join(',')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (e.g., curl, mobile apps) or matching origins
      if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error(`CORS: origin "${origin}" is not allowed.`));
      }
    },
    credentials: true,
  })
);

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(morgan('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ── Static: serve uploaded logos ─────────────────────────────────────────────
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ── API Routes ────────────────────────────────────────────────────────────────
app.use('/api/superadmin',           superadminRoutes);
app.use('/api/businesses',           businessRoutes);
app.use('/api/customer',             customerRoutes);
app.use('/api/business/auth',        businessAuthRoutes);
app.use('/api/business/staff',       businessStaffRoutes);
app.use('/api/business/notifications', businessNotifRoutes);
app.use('/api/business/reports',     businessReportsRoutes);
app.use('/api/business',             businessOpsRoutes);

// ── Health check ──────────────────────────────────────────────────────────────
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ── 404 ───────────────────────────────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ message: 'Route not found.' });
});

// ── Global error handler ──────────────────────────────────────────────────────
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({ message: err.message || 'Internal server error.' });
});

// ── Connect to MongoDB then start server ──────────────────────────────────────
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log('✅  MongoDB connected');
    app.listen(PORT, () => {
      console.log(`🚀  Server running on http://localhost:${PORT}`);
      console.log(`📁  Uploads directory: ${uploadDir}`);
    });
  })
  .catch((err) => {
    console.error('❌  MongoDB connection error:', err.message);
    process.exit(1);
  });
