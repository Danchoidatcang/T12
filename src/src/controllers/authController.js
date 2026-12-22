const express = require('express');

const HOME = { GUEST: '/index.html', MEMBER: '/member/events.html', CLUB_ADMIN: '/board/overview.html' };

module.exports = function authController({ authService }, { requireRole, COOKIE }) {
  const router = express.Router();

  router.post('/register', async (req, res) => {
    await authService.register(req.body);
    res.status(201).json({ message: 'Account created. Please log in.' });
  });

  router.post('/login', async (req, res) => {
    const { session, user } = await authService.login(req.body.email, req.body.password);
    res.cookie(COOKIE, session.token, { httpOnly: true, sameSite: 'lax' });
    res.json({ user: { fullName: user.fullName, status: user.status }, next: HOME[user.status] });
  });

  router.post('/logout', async (req, res) => {
    await authService.logout(req.cookies[COOKIE]);
    res.clearCookie(COOKIE);
    res.json({ next: '/login.html' });
  });

  router.get('/me', requireRole(), (req, res) => {
    const u = req.user;
    res.json({ fullName: u.fullName, email: u.email, status: u.status, studentId: u.studentId, joinedAt: u.joinedAt });
  });
  return router;
};
