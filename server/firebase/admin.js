const admin = require('firebase-admin');

let initialized = false;

const {
  FIREBASE_PROJECT_ID,
  FIREBASE_CLIENT_EMAIL,
  FIREBASE_PRIVATE_KEY,
} = process.env;

if (FIREBASE_PROJECT_ID && FIREBASE_CLIENT_EMAIL && FIREBASE_PRIVATE_KEY) {
  if (!admin.apps.length) {
    try {
      admin.initializeApp({
        credential: admin.credential.cert({
          projectId:   FIREBASE_PROJECT_ID,
          clientEmail: FIREBASE_CLIENT_EMAIL,
          // Env vars encode newlines as literal \n — restore them
          privateKey:  FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
        }),
      });
      initialized = true;
      console.log('✅  Firebase Admin SDK initialized');
    } catch (err) {
      console.error('❌  Firebase Admin SDK initialization failed:', err.message);
    }
  } else {
    initialized = true;
  }
} else {
  console.warn(
    '⚠️  Firebase Admin SDK NOT configured.\n' +
    '   Customer auth endpoints will return 503 until you set:\n' +
    '   FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY in server/.env'
  );
}

module.exports = { admin, initialized };
