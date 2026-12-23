// Repository giả lưu trong bộ nhớ, thay cho PostgreSQL khi test
const Registration = require('../../src/entities/Registration');

function createWorld() {
  const db = { users: [], applications: [], events: [], registrations: [], attendances: new Map() };
  let nextId = 1;

  // Thêm mới nếu chưa có id
  const insert = (list, item) => {
    if (!item.id) { item.id = nextId++; list.push(item); }
    return item;
  };
  const byId = (list, id) => list.find((x) => x.id === id) || null;
  const countByEvent = (eventId) => db.registrations.filter((r) => r.eventId === eventId).length;
  const withCount = (event) => { event.registeredCount = countByEvent(event.id); return event; };
  const statusOf = (registrationId) => db.attendances.get(registrationId)?.status || 'ABSENT';
  const joinEvent = (r) => new Registration({ ...r, event: byId(db.events, r.eventId) });
  const byStart = (a, b) => a.startTime - b.startTime || a.id - b.id;

  const userRepository = {
    findById: async (id) => byId(db.users, id),
    findByEmail: async (email) => db.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase()) || null,
    existsByEmail: async (email) => (await userRepository.findByEmail(email)) !== null,
    save: async (user) => insert(db.users, user),
    countMembers: async () => db.users.filter((u) => u.status === 'MEMBER').length,
    searchMembers: async (keyword = '') => {
      const k = keyword.trim();
      return db.users
        .filter((u) => u.status === 'MEMBER')
        .filter((u) => !k || u.fullName.toLowerCase().includes(k.toLowerCase()) || (u.studentId || '').startsWith(k))
        .map((user) => ({
          user,
          eventsAttended: db.registrations.filter((r) => r.memberId === user.id && statusOf(r.id) === 'PRESENT').length,
        }));
    },
  };

  const applicationRepository = {
    findByIdForUpdate: async (id) => byId(db.applications, id),
    findPendingByApplicant: async (userId) => db.applications.find((a) => a.applicantId === userId && a.isPending()) || null,
    findLatestByApplicant: async (userId) => db.applications.filter((a) => a.applicantId === userId).at(-1) || null,
    findPending: async () => db.applications.filter((a) => a.isPending()).map((a) => {
      a.applicantName = byId(db.users, a.applicantId)?.fullName || null;
      return a;
    }),
    save: async (app) => insert(db.applications, app),
  };

  const eventRepository = {
    findById: async (id) => { const e = byId(db.events, id); return e && withCount(e); },
    findByIdForUpdate: async (id) => byId(db.events, id),
    findUpcoming: async (now) => db.events.filter((e) => !e.isCancelled() && !e.hasStarted(now)).sort(byStart).map(withCount),
    findAll: async () => [...db.events].sort((a, b) => byStart(b, a)).map(withCount),
    save: async (event) => insert(db.events, event),
  };

  const registrationRepository = {
    findById: async (id) => { const r = byId(db.registrations, id); return r && joinEvent(r); },
    findByMemberAndEvent: async (memberId, eventId) => db.registrations.find((r) => r.memberId === memberId && r.eventId === eventId) || null,
    countByEvent: async (eventId) => countByEvent(eventId),
    save: async (registration) => insert(db.registrations, registration),
    delete: async (id) => { db.registrations.splice(db.registrations.findIndex((r) => r.id === id), 1); },
    findByMember: async (memberId) => db.registrations
      .filter((r) => r.memberId === memberId)
      .map((r) => ({ registration: joinEvent(r), attendanceStatus: statusOf(r.id) }))
      .sort((a, b) => byStart(a.registration.event, b.registration.event)),
    findByEvent: async (eventId) => db.registrations.filter((r) => r.eventId === eventId).map((r) => {
      const u = byId(db.users, r.memberId);
      return { registrationId: r.id, memberName: u.fullName, studentId: u.studentId, status: statusOf(r.id) };
    }),
  };

  const attendanceRepository = {
    failNext: false, // bật lên để giả lập lỗi lưu
    async upsert(attendance) {
      if (this.failNext) { this.failNext = false; throw new Error('save failed'); }
      db.attendances.set(attendance.registrationId, attendance);
    },
    countPresent: async (eventId) => db.registrations.filter((r) => r.eventId === eventId && statusOf(r.id) === 'PRESENT').length,
  };

  const repos = { userRepository, applicationRepository, eventRepository, registrationRepository, attendanceRepository };
  const transactionRunner = { run: (work) => work(repos) };
  return { db, transactionRunner, ...repos };
}

module.exports = { createWorld };
