// Tạo nhanh dữ liệu giả cho unit test
const User = require('../../src/entities/User');
const Event = require('../../src/entities/Event');
const Registration = require('../../src/entities/Registration');

const NOW = new Date('2026-12-20T10:00:00+07:00'); // giờ cố định để test ổn định
const minutes = (n) => new Date(NOW.getTime() + n * 60000);

async function addUser(world, props = {}) {
  const n = world.db.users.length + 1;
  return world.userRepository.save(new User({
    fullName: `User ${n}`, email: `user${n}@example.edu`, passwordHash: 'x',
    status: 'MEMBER', studentId: `TEST-${n}`, joinedAt: '2026-01-01', ...props,
  }));
}

async function addEvent(world, props = {}) {
  return world.eventRepository.save(new Event({
    createdById: 1, name: 'Workshop', place: 'Hall', capacity: 50, startTime: minutes(60), ...props,
  }));
}

async function addRegistration(world, memberId, eventId) {
  return world.registrationRepository.save(new Registration({ memberId, eventId, registeredAt: NOW }));
}

module.exports = { NOW, minutes, addUser, addEvent, addRegistration };
