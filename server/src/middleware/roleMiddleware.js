import ApiError from '../utils/ApiError.js';

/**
 * Express RBAC middleware enforcing allowed user roles on protected routes.
 */
const authorizeRoles =
  (...allowedRoles) =>
  (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required'));
    }

    const currentRole = req.user.role || 'Member';
    if (!allowedRoles.includes(currentRole)) {
      return next(
        new ApiError(
          403,
          `Access denied: requires ${allowedRoles.join(' or ')} role (current: ${currentRole})`
        )
      );
    }

    return next();
  };

export { authorizeRoles };
