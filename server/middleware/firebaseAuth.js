const { admin, initialized } = require('../firebase/admin');

/**
 * Middleware: verify Firebase ID token from Authorization: Bearer <token>
 * On success, attaches req.firebaseUser = { uid, email, name, picture, ... }
 */
const verifyFirebaseToken = async (req, res, next) => {
  if (!initialized) {
    return res.status(503).json({
      message:
        'Firebase Admin SDK is not configured on this server. ' +
        'Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY in server/.env',
    });
  }

  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'No Firebase ID token provided.' });
  }

  const idToken = authHeader.split(' ')[1];
  try {
    const decoded = await admin.auth().verifyIdToken(idToken);
    req.firebaseUser = decoded; // uid, email, name, picture, email_verified, ...
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired Firebase token.' });
  }
};

module.exports = { verifyFirebaseToken };
