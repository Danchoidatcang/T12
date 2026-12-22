const express = require('express');

module.exports = function eventController({ eventService }, { requireRole }) {
  const publicRouter = express.Router();
  publicRouter.get('/public', async (req, res) => res.json(await eventService.listPublicUpcoming()));
  publicRouter.get('/upcoming', requireRole('MEMBER'), async (req, res) => res.json(await eventService.listUpcoming(req.user.id)));

  const adminRouter = express.Router();
  adminRouter.use(requireRole('CLUB_ADMIN'));
  adminRouter.get('/', async (req, res) => res.json(await eventService.listAllForAdmin()));
  adminRouter.post('/', async (req, res) => {
    const event = await eventService.createEvent(req.user.id, req.body);
    res.status(201).json({ id: event.id });
  });
  adminRouter.get('/:id', async (req, res) => res.json(await eventService.getEvent(Number(req.params.id))));
  adminRouter.put('/:id', async (req, res) => {
    const event = await eventService.updateEvent(Number(req.params.id), req.body);
    res.json({ id: event.id });
  });
  adminRouter.post('/:id/cancel', async (req, res) => res.json(await eventService.cancelEvent(Number(req.params.id))));
  return { publicRouter, adminRouter };
};
