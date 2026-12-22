const RegistrationService = require('../../src/services/RegistrationService');
const { createWorld } = require('../fakes/world');
const { NOW, minutes, addUser, addEvent, addRegistration } = require('../fakes/builders');
const errors = require('../../src/errors');
const Registration = require('../../src/entities/Registration');
const Event = require('../../src/entities/Event');

function setup() {
  const world = createWorld();
  const service = new RegistrationService({ registrationRepository: world.registrationRepository, transactionRunner: world.transactionRunner, clock: () => NOW });
  return { world, service };
}
async function eventWith(world, capacity, registered) {
  const event = await addEvent(world, { capacity });
  for (let i = 0; i < registered; i++) await addRegistration(world, (await addUser(world)).id, event.id);
  return event;
}

describe('RegistrationService.register (UC-10): biên 48/49/50 trên capacity 50 (BR-02)', () => {
  test.each([[48, true], [49, true], [50, false]])('đã có %i/50 đăng ký: đăng ký được = %s', async (count, ok) => {
    const { world, service } = setup();
    const event = await eventWith(world, 50, count);
    const me = await addUser(world);
    const call = service.register(me.id, event.id);
    if (ok) { await expect(call).resolves.toMatchObject({ memberId: me.id, eventId: event.id }); expect(world.db.registrations).toHaveLength(count + 1); }
    else await expect(call).rejects.toThrow(errors.EventFullException);
  });
  test('đăng ký lần hai bị từ chối (BR-03)', async () => {
    const { world, service } = setup();
    const event = await eventWith(world, 10, 0);
    const me = await addUser(world);
    await service.register(me.id, event.id);
    await expect(service.register(me.id, event.id)).rejects.toThrow(errors.AlreadyRegisteredException);
  });
  test('đã bắt đầu, đã hủy hoặc không tồn tại: EventNotOpen (BR-05, BR-07)', async () => {
    const { world, service } = setup();
    const me = await addUser(world);
    await expect(service.register(me.id, (await addEvent(world, { startTime: NOW })).id)).rejects.toThrow(errors.EventNotOpenException);
    await expect(service.register(me.id, (await addEvent(world, { status: 'CANCELLED' })).id)).rejects.toThrow(errors.EventNotOpenException);
    await expect(service.register(me.id, 999)).rejects.toThrow(errors.EventNotOpenException);
  });
  test('trước giờ bắt đầu 1 phút vẫn đăng ký được', async () => {
    const { world, service } = setup();
    const event = await addEvent(world, { startTime: minutes(1) });
    await expect(service.register((await addUser(world)).id, event.id)).resolves.toBeDefined();
  });
  test('thứ tự kiểm tra: sự kiện đã bắt đầu được báo trước "đầy" và "đã đăng ký"', async () => {
    const { world, service } = setup();
    const event = await eventWith(world, 1, 1);
    event.startTime = minutes(-1);
    await expect(service.register((await addUser(world)).id, event.id)).rejects.toThrow(errors.EventNotOpenException);
  });
  test('lỗi UNIQUE của database cũng được đổi thành AlreadyRegistered', async () => {
    const { world, service } = setup();
    const event = await eventWith(world, 10, 0);
    world.registrationRepository.save = async () => { const e = new Error('dup'); e.code = '23505'; throw e; };
    await expect(service.register((await addUser(world)).id, event.id)).rejects.toThrow(errors.AlreadyRegisteredException);
  });
});

describe('RegistrationService.cancel (UC-11)', () => {
  test('hủy đăng ký của chính mình trước giờ bắt đầu: dòng bị xóa', async () => {
    const { world, service } = setup();
    const me = await addUser(world);
    const event = await addEvent(world);
    const reg = await addRegistration(world, me.id, event.id);
    expect(await service.cancel(me.id, reg.id)).toEqual({ eventId: event.id });
    expect(world.db.registrations).toHaveLength(0);
  });
  test('hủy hộ người khác: Forbidden (403) và dòng còn nguyên', async () => {
    const { world, service } = setup();
    const owner = await addUser(world);
    const other = await addUser(world);
    const reg = await addRegistration(world, owner.id, (await addEvent(world)).id);
    await expect(service.cancel(other.id, reg.id)).rejects.toThrow(errors.ForbiddenException);
    expect(world.db.registrations).toHaveLength(1);
  });
  test('sự kiện đã bắt đầu hoặc đã hủy: RegistrationNotCancellable; không tồn tại: NotFound', async () => {
    const { world, service } = setup();
    const me = await addUser(world);
    const started = await addRegistration(world, me.id, (await addEvent(world, { startTime: NOW })).id);
    const cancelled = await addRegistration(world, me.id, (await addEvent(world, { status: 'CANCELLED' })).id);
    await expect(service.cancel(me.id, started.id)).rejects.toThrow(errors.RegistrationNotCancellableException);
    await expect(service.cancel(me.id, cancelled.id)).rejects.toThrow(errors.RegistrationNotCancellableException);
    await expect(service.cancel(me.id, 999)).rejects.toThrow(errors.NotFoundException);
  });
  test('sau khi hủy, chỗ được trả lại và đăng ký lại được', async () => {
    const { world, service } = setup();
    const event = await eventWith(world, 1, 0);
    const me = await addUser(world);
    const reg = await service.register(me.id, event.id);
    await expect(service.register((await addUser(world)).id, event.id)).rejects.toThrow(errors.EventFullException);
    await service.cancel(me.id, reg.id);
    await expect(service.register(me.id, event.id)).resolves.toBeDefined();
  });
});

describe('RegistrationService.listByMember (S07)', () => {
  test('chỉ các đăng ký chưa tới giờ; sự kiện bị hủy hiện "Event cancelled" và không có nút hủy', async () => {
    const { world, service } = setup();
    const me = await addUser(world);
    await addRegistration(world, me.id, (await addEvent(world, { name: 'Open' })).id);
    await addRegistration(world, me.id, (await addEvent(world, { name: 'Called off', status: 'CANCELLED' })).id);
    await addRegistration(world, me.id, (await addEvent(world, { name: 'Past', startTime: minutes(-60) })).id);
    const rows = await service.listByMember(me.id);
    expect(rows.map((r) => [r.eventName, r.status, r.canCancel])).toEqual([['Open', 'Registered', true], ['Called off', 'Event cancelled', false]]);
  });
});

describe('Registration (entity)', () => {
  const makeEvent = (props) => new Event({ createdById: 1, name: 'E', place: 'P', capacity: 50, startTime: minutes(60), ...props });
  test('Registration.canBeCancelled phụ thuộc Event (BR-05, BR-07)', () => {
    expect(new Registration({ memberId: 1, eventId: 1, event: makeEvent() }).canBeCancelled(NOW)).toBe(true);
    expect(new Registration({ memberId: 1, eventId: 1, event: makeEvent({ startTime: NOW }) }).canBeCancelled(NOW)).toBe(false);
    expect(new Registration({ memberId: 1, eventId: 1 }).canBeCancelled(NOW)).toBe(false);
  });
});
