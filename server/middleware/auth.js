const jwt = require('jsonwebtoken');

/**
 * Middleware: protect superadmin routes with a JWT Bearer token.
 * Attaches the decoded payload to req.superAdmin on success.
 */
const protect = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Not authorized — no token provided.' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.superAdmin = decoded;
    next();
  } catch (err) {
    const message =
      err.name === 'TokenExpiredError'
        ? 'Not authorized — token has expired.'
        : 'Not authorized — invalid token.';
    return res.status(401).json({ message });
  }
};

module.exports = { protect };
