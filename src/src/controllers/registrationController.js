const express = require('express');

module.exports = function registrationController({ registrationService, reportService }, { requireRole }) {
  const router = express.Router();
  const member = requireRole('MEMBER');
  router.post('/events/:eventId/registrations', member, async (req, res) => {
    const registration = await registrationService.register(req.user.id, Number(req.params.eventId));
    res.status(201).json({ registrationId: registration.id });
  });
  router.get('/registrations/mine', member, async (req, res) => {
    res.json({
      registrations: await registrationService.listByMember(req.user.id),
      ...(await reportService.memberHistory(req.user.id)),
    });
  });
  router.delete('/registrations/:id', member, async (req, res) => {
    res.json(await registrationService.cancel(req.user.id, Number(req.params.id)));
  });
  return router;
};
