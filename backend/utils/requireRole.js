/**
 * requireRole.js
 * Role-based authorization middleware factory.
 * Usage: router.use(requireRole('admin'))
 *        router.use(requireRole('admin', 'coordinator'))
 *
 * Must be used AFTER authMiddleware (which populates req.user).
 */
module.exports = (...allowedRoles) => (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Unauthorized: no authenticated user.' });
  }
  if (!allowedRoles.includes(req.user.role)) {
    return res.status(403).json({ error: 'Forbidden: you do not have permission to access this resource.' });
  }
  next();
};
