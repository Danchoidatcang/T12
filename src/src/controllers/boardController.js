const express = require('express');

module.exports = function boardController({ memberService, attendanceService, reportService }, { requireRole }) {
  const router = express.Router();
  router.use(requireRole('CLUB_ADMIN'));
  router.get('/members', async (req, res) => res.json(await memberService.listMembers(String(req.query.keyword || ''))));
  router.get('/overview', async (req, res) => res.json(await reportService.overview()));
  router.get('/events/:id/attendance', async (req, res) => res.json(await attendanceService.getSheet(Number(req.params.id))));
  router.post('/registrations/:id/checkin', async (req, res) => res.json(await attendanceService.checkIn(Number(req.params.id))));
  router.post('/registrations/:id/undo', async (req, res) => res.json(await attendanceService.undo(Number(req.params.id))));
  return router;
};
