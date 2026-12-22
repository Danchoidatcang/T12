const path = require('path');
const {
  ForbiddenException, SessionExpiredException,
} = require('../errors');

const PUBLIC_DIR = path.join(__dirname, '..', '..', 'public');
const COOKIE = 'sid';

function createAuthMiddleware(authService) {
  const requireRole = (roles) => async (req, res, next) => {
    req.user = await authService.authorize(req.cookies[COOKIE], roles);
    next();
  };

  const pageGuard = (roles) => async (req, res, next) => {
    try {
      req.user = await authService.authorize(req.cookies[COOKIE], roles);
      next();
    } catch (err) {
      if (err instanceof ForbiddenException) return res.status(403).sendFile(path.join(PUBLIC_DIR, '403.html'));
      if (err instanceof SessionExpiredException) return res.redirect('/session-expired.html');
      return res.redirect('/login.html');
    }
  };
  return { requireRole, pageGuard, COOKIE };
}
module.exports = { createAuthMiddleware, PUBLIC_DIR };
