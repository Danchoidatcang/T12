const ReportService = require('../../src/services/ReportService');
const { createWorld } = require('../fakes/world');
const { NOW, minutes, addUser, addEvent, addRegistration } = require('../fakes/builders');

describe('ReportService (S07 lịch sử, S09 tổng quan, BR-09)', () => {
  function report(world) {
    return new ReportService({ registrationRepository: world.registrationRepository, applicationRepository: world.applicationRepository, userRepository: world.userRepository, eventRepository: world.eventRepository, clock: () => NOW });
  }
  test('memberHistory: số lần có mặt, tỉ lệ làm tròn và số đăng ký sắp tới', async () => {
    const world = createWorld();
    const me = await addUser(world);
    for (let i = 0; i < 3; i++) {
      const reg = await addRegistration(world, me.id, (await addEvent(world, { name: `Past ${i}`, startTime: minutes(-60 * (i + 1)) })).id);
      if (i < 2) world.db.attendances.set(reg.id, { registrationId: reg.id, status: 'PRESENT' });
    }
    await addRegistration(world, me.id, (await addEvent(world)).id);
    const h = await report(world).memberHistory(me.id);
    expect([h.eventsAttended, h.attendanceRate, h.upcomingRegistrations, h.history.length]).toEqual([2, 67, 1, 3]);
    expect(h.history.filter((x) => x.status === 'Absent')).toHaveLength(1);
  });
  test('memberHistory của người chưa tham gia gì: tất cả bằng 0', async () => {
    const world = createWorld();
    expect(await report(world).memberHistory((await addUser(world)).id)).toMatchObject({ eventsAttended: 0, attendanceRate: 0, upcomingRegistrations: 0, history: [] });
  });
  test('overview: số đơn chờ, số thành viên, sự kiện kế tiếp', async () => {
    const world = createWorld();
    await addUser(world);
    await addEvent(world, { name: 'First', capacity: 5, startTime: minutes(30) });
    await addEvent(world, { name: 'Second', startTime: minutes(90) });
    const o = await report(world).overview();
    expect([o.pendingRequests, o.members, o.nextEvent.name, o.upcomingEvents.length]).toEqual([0, 1, 'First', 2]);
    expect((await report(createWorld()).overview()).nextEvent).toBeNull();
  });
});
