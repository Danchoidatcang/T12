const express = require('express');

module.exports = function applicationController({ applicationService }, { requireRole }) {
  const router = express.Router();
  router.post('/', requireRole('GUEST'), async (req, res) => {
    const app = await applicationService.apply(req.user.id, req.body);
    res.status(201).json({ id: app.id, status: app.status });
  });
  router.get('/mine', requireRole(['GUEST', 'MEMBER']), async (req, res) => {
    res.json({ application: await applicationService.getMyApplication(req.user.id) });
  });
  router.get('/pending', requireRole('CLUB_ADMIN'), async (req, res) => {
    res.json(await applicationService.listPending());
  });
  router.post('/:id/approve', requireRole('CLUB_ADMIN'), async (req, res) => {
    res.json(await applicationService.approve(Number(req.params.id), req.user.id));
  });
  router.post('/:id/reject', requireRole('CLUB_ADMIN'), async (req, res) => {
    res.json(await applicationService.reject(Number(req.params.id), req.user.id));
  });
  return router;
};
