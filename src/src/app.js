const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');
const { createAuthMiddleware, PUBLIC_DIR } = require('./middleware/auth');
const errorHandler = require('./middleware/errorHandler');
const authController = require('./controllers/authController');
const applicationController = require('./controllers/applicationController');
const eventController = require('./controllers/eventController');
const registrationController = require('./controllers/registrationController');
const boardController = require('./controllers/boardController');

function createApp(container) {
  const app = express();
  const auth = createAuthMiddleware(container.authService);
  // Chặn đường dẫn mã hoá (%), "//", "/./" vì express.static giải mã chúng và lách qua pageGuard.
  app.use((req, res, next) => (/%|\\|\/\/|\/\.{1,2}(\/|$)/.test(req.path) ? res.status(404).end() : next()));
  app.use(express.json());
  // Express 5 để req.body = undefined khi request không có JSON; tránh lỗi 500.
  app.use((req, res, next) => {
    if (!req.body || typeof req.body !== 'object') req.body = {};
    next();
  });
  app.use(cookieParser());

  app.use('/api/auth', authController(container, auth));
  app.use('/api/applications', applicationController(container, auth));
  const events = eventController(container, auth);
  app.use('/api/events', events.publicRouter);
  app.use('/api/admin/events', events.adminRouter);
  app.use('/api', registrationController(container, auth));
  app.use('/api/admin', boardController(container, auth));
  app.use('/api', (req, res) => res.status(404).json({ code: 'NOT_FOUND', message: 'Not found.' }));

  const send = (file) => (req, res) => res.sendFile(path.join(PUBLIC_DIR, file));
  app.get('/apply.html', auth.pageGuard('GUEST'), send('apply.html'));
  app.get('/application-status.html', auth.pageGuard(['GUEST', 'MEMBER']), send('application-status.html'));
  app.use('/member', auth.pageGuard('MEMBER'), express.static(path.join(PUBLIC_DIR, 'member')));
  app.use('/board', auth.pageGuard('CLUB_ADMIN'), express.static(path.join(PUBLIC_DIR, 'board')));
  app.use(express.static(PUBLIC_DIR, { index: 'index.html' }));

  app.use(errorHandler);
  return app;
}
module.exports = { createApp };
