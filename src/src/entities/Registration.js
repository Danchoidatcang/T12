class Registration {
  constructor({ id = null, memberId, eventId, registeredAt, event = null }) {
    this.id = id;
    this.memberId = memberId;
    this.eventId = eventId;
    this.registeredAt = registeredAt;
    this.event = event;
  }
  canBeCancelled(now) { return !!this.event && this.event.canCancel(now); }
}
module.exports = Registration;
