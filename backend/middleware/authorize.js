/**
 * Role-Based Access Control (RBAC) and Authorization Middleware.
 */

/**
 * Middleware to restrict route access to specific user roles.
 * @param  {...string} allowedRoles - One or more allowed roles (e.g., 'admin', 'coordinator', 'accountant').
 */
const requireRole = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required. No user identity found.',
        code: 'UNAUTHENTICATED',
      });
    }

    const userRole = (req.user.role || '').toLowerCase().trim();
    const normalizedAllowed = allowedRoles.map((r) => r.toLowerCase().trim());

    // Superadmin or Admin always has access unless explicitly excluded
    if (userRole === 'admin' || userRole === 'superadmin' || normalizedAllowed.includes(userRole)) {
      return next();
    }

    return res.status(403).json({
      success: false,
      error: `Access denied. Requires one of the following roles: [${allowedRoles.join(', ')}]`,
      code: 'FORBIDDEN',
    });
  };
};

/**
 * Middleware to check specific feature access.
 * @param {string} featureKey - The feature flag key to verify in user permissions.
 */
const requireFeature = (featureKey) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required.',
        code: 'UNAUTHENTICATED',
      });
    }

    // Admins bypass feature permission checks
    if (req.user.role === 'admin' || req.user.role === 'superadmin') {
      return next();
    }

    const userFeatures = req.user.features || {};
    if (userFeatures[featureKey] === true || userFeatures[featureKey] === 1) {
      return next();
    }

    return res.status(403).json({
      success: false,
      error: `Access denied. You do not have permission for the feature '${featureKey}'.`,
      code: 'FEATURE_DISABLED',
    });
  };
};

module.exports = {
  requireRole,
  requireFeature,
};
