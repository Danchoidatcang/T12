class ReportService {
  constructor({ registrationRepository, applicationRepository, userRepository, eventRepository, clock = () => new Date() }) {
    this.registrationRepository = registrationRepository;
    this.applicationRepository = applicationRepository;
    this.userRepository = userRepository;
    this.eventRepository = eventRepository;
    this.clock = clock;
  }

  async memberHistory(userId) {
    const now = this.clock();
    const all = await this.registrationRepository.findByMember(userId);
    const held = all.filter(({ registration }) => registration.event.hasStarted(now) && !registration.event.isCancelled());
    const attended = held.filter((x) => x.attendanceStatus === 'PRESENT').length;
    return {
      eventsAttended: attended,
      attendanceRate: held.length ? Math.round((attended * 100) / held.length) : 0,
      upcomingRegistrations: all.filter(({ registration }) => registration.canBeCancelled(now)).length,
      history: held.map(({ registration, attendanceStatus }) => ({
        eventName: registration.event.name, startTime: registration.event.startTime,
        status: attendanceStatus === 'PRESENT' ? 'Attended' : 'Absent',
      })),
    };
  }

  async overview() {
    const now = this.clock();
    const pending = await this.applicationRepository.findPending();
    const upcoming = await this.eventRepository.findUpcoming(now);
    const next = upcoming[0] || null;
    return {
      pendingRequests: pending.length,
      members: await this.userRepository.countMembers(),
      nextEvent: next && { name: next.name, registeredCount: next.registeredCount, capacity: next.capacity },
      upcomingEvents: upcoming.slice(0, 5).map((e) => ({ name: e.name, startTime: e.startTime, registeredCount: e.registeredCount, capacity: e.capacity })),
    };
  }
}
module.exports = ReportService;
