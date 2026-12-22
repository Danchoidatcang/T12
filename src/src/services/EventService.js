const Event = require('../entities/Event');
const { validateEvent } = require('../validators');
const { NotFoundException, CapacityTooLowException, EventNotEditableException } = require('../errors');

class EventService {
  constructor({ eventRepository, registrationRepository, transactionRunner, clock = () => new Date() }) {
    this.eventRepository = eventRepository;
    this.registrationRepository = registrationRepository;
    this.transactionRunner = transactionRunner;
    this.clock = clock;
  }

  async createEvent(adminId, data) {
    const valid = validateEvent(data, this.clock());
    const event = new Event({ createdById: adminId, ...valid });
    return this.eventRepository.save(event);
  }

  updateEvent(eventId, data) {
    return this.transactionRunner.run(async ({ eventRepository, registrationRepository }) => {
      const now = this.clock();
      const event = await eventRepository.findByIdForUpdate(eventId);
      if (!event) throw new NotFoundException('Event not found.');
      if (!event.canEdit(now)) throw new EventNotEditableException();
      event.update(validateEventForUpdate(event, data, now), now);
      const registered = await registrationRepository.countByEvent(eventId);
      if (event.capacity < registered) {
        throw new CapacityTooLowException(`Capacity cannot be lower than the number of registered members (${registered}).`);
      }
      await eventRepository.save(event);
      return event;
    });
  }

  cancelEvent(eventId) {
    return this.transactionRunner.run(async ({ eventRepository, registrationRepository }) => {
      const event = await eventRepository.findByIdForUpdate(eventId);
      if (!event) throw new NotFoundException('Event not found.');
      event.cancel(this.clock());
      await eventRepository.save(event);
      return { eventId, affectedRegistrations: await registrationRepository.countByEvent(eventId) };
    });
  }

  async getEvent(eventId) {
    const event = await this.eventRepository.findById(eventId);
    if (!event) throw new NotFoundException('Event not found.');
    return this.toAdminRow(event, this.clock());
  }

  async listUpcoming(userId) {
    const events = await this.eventRepository.findUpcoming(this.clock());
    const mine = new Set((await this.registrationRepository.findByMember(userId)).map((x) => x.registration.eventId));
    return events.map((e, index) => ({ ...this.toSummary(e), registeredByMe: mine.has(e.id), isNext: index === 0 }));
  }

  async listPublicUpcoming() {
    const events = await this.eventRepository.findUpcoming(this.clock());
    return events.map((e) => this.toSummary(e));
  }

  async listAllForAdmin() {
    const now = this.clock();
    return (await this.eventRepository.findAll()).map((e) => this.toAdminRow(e, now));
  }

  toSummary(e) {
    return {
      eventId: e.id, name: e.name, description: e.description, startTime: e.startTime, place: e.place,
      capacity: e.capacity, registeredCount: e.registeredCount, isFull: e.isFull(),
    };
  }
  toAdminRow(e, now) {
    return {
      ...this.toSummary(e), status: e.displayStatus(now),
      canEdit: e.canEdit(now), canCancel: e.canCancel(now), canViewAttendance: e.canMarkAttendance(now),
    };
  }
}

function validateEventForUpdate(event, data, now) {
  const sameStart = data.startTime && new Date(data.startTime).getTime() === event.startTime.getTime();
  return validateEvent(data, sameStart ? new Date(0) : now);
}
module.exports = EventService;
