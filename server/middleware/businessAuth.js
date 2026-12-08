const jwt = require('jsonwebtoken');

/**
 * Middleware: protect business routes with a JWT that has role === 'business'.
 * Attaches req.business = { id: businessId } on success.
 */
const authenticateBusiness = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Not authorized — no token provided.' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (decoded.role !== 'business') {
      return res.status(403).json({ message: 'Not authorized — business token required.' });
    }

    req.business = { id: decoded.id }; // id IS the businessId
    next();
  } catch (err) {
    const message =
      err.name === 'TokenExpiredError'
        ? 'Not authorized — token has expired. Please log in again.'
        : 'Not authorized — invalid token.';
    return res.status(401).json({ message });
  }
};

module.exports = { authenticateBusiness };
