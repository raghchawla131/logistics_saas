// backend/src/middleware/authMiddleware.js
import jwt from 'jsonwebtoken';

/**
 * Middleware to authenticate requests using JWT tokens issued by authController.
 * Validates the token against the JWT_SECRET and populates req.user.
 */
export const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  
  // Format should be: Bearer <token>
  const token = authHeader && authHeader.startsWith('Bearer ') 
    ? authHeader.split(' ')[1] 
    : null;

  if (!token) {
    console.warn(`🔒 [authMiddleware] Access blocked: Missing Authorization token.`);
    return res.status(401).json({ error: 'Access denied: Authorization token is required' });
  }

  try {
    const verified = jwt.verify(token, process.env.JWT_SECRET);
    req.user = verified;
    console.log(`🔒 [authMiddleware] Token verified successfully for user: ${verified.email}`);
    next();
  } catch (error) {
    console.error(`🔒 [authMiddleware] Access blocked: Invalid or expired token:`, error.message);
    return res.status(403).json({ error: 'Access denied: Invalid or expired token' });
  }
};
