const Registration = require('../entities/Registration');
const {
  EventNotOpenException, AlreadyRegisteredException, EventFullException,
  NotFoundException, ForbiddenException, RegistrationNotCancellableException,
} = require('../errors');

class RegistrationService {
  constructor({ registrationRepository, transactionRunner, clock = () => new Date() }) {
    this.registrationRepository = registrationRepository;
    this.transactionRunner = transactionRunner;
    this.clock = clock;
  }

  register(userId, eventId) {
    return this.transactionRunner.run(async ({ eventRepository, registrationRepository }) => {
      const now = this.clock();
      const event = await eventRepository.findByIdForUpdate(eventId);
      if (!event || !event.canRegister(now)) throw new EventNotOpenException();
      if (await registrationRepository.findByMemberAndEvent(userId, eventId)) throw new AlreadyRegisteredException();
      event.registeredCount = await registrationRepository.countByEvent(eventId);
      if (event.isFull()) throw new EventFullException();
      const registration = new Registration({ memberId: userId, eventId, registeredAt: now });
      try {
        return await registrationRepository.save(registration);
      } catch (err) {
        if (err.code === '23505') throw new AlreadyRegisteredException();
        throw err;
      }
    });
  }

  async cancel(userId, registrationId) {
    const registration = await this.registrationRepository.findById(registrationId);
    if (!registration) throw new NotFoundException('Registration not found.');
    if (registration.memberId !== userId) throw new ForbiddenException();
    if (!registration.canBeCancelled(this.clock())) throw new RegistrationNotCancellableException();
    await this.registrationRepository.delete(registrationId);
    return { eventId: registration.eventId };
  }

  async listByMember(userId) {
    const now = this.clock();
    const all = await this.registrationRepository.findByMember(userId);
    return all
      .filter(({ registration }) => !registration.event.hasStarted(now))
      .map(({ registration }) => ({
        registrationId: registration.id, eventName: registration.event.name, startTime: registration.event.startTime,
        status: registration.event.isCancelled() ? 'Event cancelled' : 'Registered',
        canCancel: registration.canBeCancelled(now),
      }));
  }
}
module.exports = RegistrationService;
