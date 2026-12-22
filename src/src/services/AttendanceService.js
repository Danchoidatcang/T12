const Attendance = require('../entities/Attendance');
const { AttendanceNotOpenException, NotFoundException, SaveFailedException } = require('../errors');

class AttendanceService {
  constructor({ eventRepository, registrationRepository, attendanceRepository, clock = () => new Date() }) {
    this.eventRepository = eventRepository;
    this.registrationRepository = registrationRepository;
    this.attendanceRepository = attendanceRepository;
    this.clock = clock;
  }

  async getSheet(eventId) {
    const event = await this.eventRepository.findById(eventId);
    if (!event) throw new NotFoundException('Event not found.');
    if (!event.canMarkAttendance(this.clock())) throw new AttendanceNotOpenException();
    const rows = await this.registrationRepository.findByEvent(eventId);
    const present = rows.filter((r) => r.status === 'PRESENT').length;
    return {
      event: { id: event.id, name: event.name, startTime: event.startTime, place: event.place, capacity: event.capacity },
      rows, summary: { present, registered: rows.length },
    };
  }
  checkIn(registrationId) { return this.mark(registrationId, true); }
  undo(registrationId) { return this.mark(registrationId, false); }

  async mark(registrationId, present) {
    const now = this.clock();
    const registration = await this.registrationRepository.findById(registrationId);
    if (!registration) throw new NotFoundException('Registration not found.');
    if (!registration.event.canMarkAttendance(now)) throw new AttendanceNotOpenException();
    const attendance = new Attendance({ registrationId });
    if (present) attendance.checkIn(now); else attendance.undo(now);
    try {
      await this.attendanceRepository.upsert(attendance);
    } catch {
      throw new SaveFailedException();
    }
    const eventId = registration.eventId;
    return {
      registrationId, status: attendance.status,
      present: await this.attendanceRepository.countPresent(eventId),
      registered: await this.registrationRepository.countByEvent(eventId),
    };
  }
}
module.exports = AttendanceService;
