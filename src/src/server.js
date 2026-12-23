// Điểm bắt đầu của ứng dụng: npm start
const config = require('./config');
const { createContainer } = require('./container');
const { createApp } = require('./app');

const app = createApp(createContainer());
// Chỉ chạy trên máy local (ADR-004)
app.listen(config.port, 'localhost', (err) => {
  if (err) throw err;
  console.log(`ClubHub: http://localhost:${config.port}`);
});
