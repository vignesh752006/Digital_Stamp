/**
 * seed.js — Creates the initial Super Admin account.
 *
 * Usage:
 *   Copy .env.example → .env and set SEED_ADMIN_EMAIL + SEED_ADMIN_PASSWORD
 *   then run: npm run seed
 *
 * The script is idempotent — safe to run multiple times.
 */

require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const SuperAdmin = require('./models/SuperAdmin');

async function seed() {
  const email = process.env.SEED_ADMIN_EMAIL;
  const password = process.env.SEED_ADMIN_PASSWORD;

  if (!email || !password) {
    console.error(
      '❌  SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD must be set in your .env file.'
    );
    process.exit(1);
  }

  if (!process.env.MONGO_URI) {
    console.error('❌  MONGO_URI must be set in your .env file.');
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGO_URI);
  console.log('✅  MongoDB connected');

  const existing = await SuperAdmin.findOne({ email: email.toLowerCase().trim() });
  if (existing) {
    console.log(`ℹ️   Super admin with email "${email}" already exists. Skipping.`);
    await mongoose.disconnect();
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  await SuperAdmin.create({ email: email.toLowerCase().trim(), passwordHash });

  console.log(`✅  Super admin created successfully.`);
  console.log(`    Email   : ${email}`);
  console.log(`    Password: ${password}  (store this securely — it will not be shown again)`);

  await mongoose.disconnect();
  console.log('🔌  Disconnected from MongoDB.');
}

seed().catch((err) => {
  console.error('❌  Seed error:', err.message);
  process.exit(1);
});
