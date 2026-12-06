const { AppError } = require('./error.middleware');

function requireRoles(...allowedRoles) {
  const flatRoles = allowedRoles.flat();
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required.'));
    }

    if (flatRoles.length > 0 && !flatRoles.includes(req.user.role)) {
      return next(
        new AppError(
          403,
          'FORBIDDEN',
          `Role '${req.user.role}' is not permitted to perform this action.`,
        ),
      );
    }

    return next();
  };
}

module.exports = { requireRoles };
