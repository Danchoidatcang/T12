const { createApp } = require('../../src/app');
const { createContainer } = require('../../src/container');

describe('HTTP: chặn lách đường dẫn và request thiếu body', () => {
  let server;
  let base;
  beforeAll((done) => {
    const pool = { query: async () => ({ rows: [] }) };
    server = createApp(createContainer({ pool })).listen(0, () => {
      base = `http://localhost:${server.address().port}`;
      done();
    });
  });
  afterAll((done) => { server.close(done); });

  test.each(['/%6Dember/events.html', '//member/events.html', '/apply%2Ehtml'])('%s trả 404', async (url) => {
    expect((await fetch(base + url)).status).toBe(404);
  });

  test.each([['/api/auth/login', 401], ['/api/auth/register', 400]])('%s không body trả %i', async (url, status) => {
    expect((await fetch(base + url, { method: 'POST' })).status).toBe(status);
  });
});
