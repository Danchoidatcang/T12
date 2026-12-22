const { EventNotEditableException, EventNotCancellableException } = require('../errors');

class Event {
  constructor({ id = null, createdById, name, description = null, startTime, place, capacity, status = 'UPCOMING', registeredCount = 0 }) {
    this.id = id;
    this.createdById = createdById;
    this.name = name;
    this.description = description;
    this.startTime = new Date(startTime);
    this.place = place;
    this.capacity = capacity;
    this.status = status;
    this.registeredCount = registeredCount;
  }
  hasStarted(now) { return this.startTime.getTime() <= now.getTime(); }
  isCancelled() { return this.status === 'CANCELLED'; }
  freeSlots() { return this.capacity - this.registeredCount; }
  isFull() { return this.registeredCount >= this.capacity; }
  canEdit(now) { return !this.hasStarted(now) && !this.isCancelled(); }
  canCancel(now) { return !this.hasStarted(now) && !this.isCancelled(); }
  canRegister(now) { return !this.hasStarted(now) && !this.isCancelled(); }
  canMarkAttendance(now) { return this.hasStarted(now) && !this.isCancelled(); }

  displayStatus(now) {
    if (this.isCancelled()) return 'CANCELLED';
    return this.hasStarted(now) ? 'STARTED' : 'UPCOMING';
  }
  update({ name, description, startTime, place, capacity }, now) {
    if (!this.canEdit(now)) throw new EventNotEditableException();
    this.name = name;
    this.description = description;
    this.startTime = new Date(startTime);
    this.place = place;
    this.capacity = capacity;
  }
  cancel(now) {
    if (!this.canCancel(now)) throw new EventNotCancellableException();
    this.status = 'CANCELLED';
  }
}
module.exports = Event;
