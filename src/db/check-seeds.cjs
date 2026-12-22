'use strict';
// Destructive smoke test: only for a disposable *_test database.
const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { Client } = require('pg');
require('dotenv').config({path: path.join(__dirname, '..', '.env')});

// scenario, variant, members, events, registrations, present, started, cancelled
const cases = [
  ['DS-01','default',2,0,0,0,0,0],
  ['DS-01','applications',2,0,0,0,0,0],
  ...[['default',49],['48',48],['49',49],['50',50]].map(([v,n]) => ['DS-02',v,n+20,1,n,0,0,0]),
  ...[['default',10],['10',10],['44',44],['45',45],['46',46]].map(([v,n]) => ['DS-03',v,n+2,1,n,0,0,0]),
  ['DS-04','default',5,1,3,0,0,1],
  ['DS-05','default',6,1,5,0,1,0],
  ['DS-05','empty',2,1,0,0,1,0],
  ['DS-05','unregistered',7,1,5,0,1,0],
  ['DS-06','default',12,1,12,0,0,0],
  ['DS-06','privacy',13,2,13,0,0,0],
  ['DS-06','cancelled',12,1,12,0,0,1],
  ['DS-07','no-members',0,4,0,0,1,1],
  ['DS-07','no-events',3,0,0,0,0,0],
  ['DS-07','no-registrations',3,4,0,0,1,1],
  ['DS-07','default',3,4,2,1,1,1],
];
const countsSql = `SELECT
  (SELECT count(*) FROM users WHERE status='MEMBER') AS members,
  (SELECT count(*) FROM events) AS events,
  (SELECT count(*) FROM registrations) AS registrations,
  (SELECT count(*) FROM attendances WHERE status='PRESENT') AS present,
  (SELECT count(*) FROM events WHERE status<>'CANCELLED' AND start_time<=CURRENT_TIMESTAMP(0)) AS started,
  (SELECT count(*) FROM events WHERE status='CANCELLED') AS cancelled`;

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString || process.env.ALLOW_TEST_RESET !== 'YES' ||
      !decodeURIComponent(new URL(connectionString).pathname.slice(1)).endsWith('_test')) {
    throw new Error('Use a disposable *_test database and ALLOW_TEST_RESET=YES.');
  }
  assert.equal(cases.length,22);
  for (const [scenario,variant,...expected] of cases) {
    const label = `${scenario}/${variant}`;
    execFileSync(process.execPath,[path.join(__dirname,'seed.cjs'),scenario,variant],{stdio:'inherit'});
    const client = new Client({connectionString});
    await client.connect();
    try {
      await client.query('SET search_path TO public');
      for (const tz of ['UTC','Asia/Ho_Chi_Minh']) {
        await client.query('SELECT set_config($1,$2,false)',['TimeZone',tz]);
        const {rows:[row]} = await client.query(countsSql);
        assert.deepEqual(['members','events','registrations','present','started','cancelled'].map(k => Number(row[k])),expected,`${label} ${tz}`);
      }
      const {rows:[checks]} = await client.query(`SELECT
        (SELECT count(*) FROM information_schema.columns WHERE table_schema='public'
          AND table_name IN ('users','membership_applications','events','registrations','attendances')
          AND data_type='timestamp with time zone' AND datetime_precision=0) AS tz_columns,
        (SELECT count(*) FROM users WHERE (status='MEMBER')<>(joined_at IS NOT NULL)) AS bad_dates,
        (SELECT count(*) FROM users WHERE password_hash !~ '^[$]2[aby][$]10[$]') AS bad_hashes,
        (SELECT count(*) FROM (SELECT e.id FROM events e JOIN registrations r ON r.event_id=e.id GROUP BY e.id HAVING count(*)>e.capacity) v) AS over_capacity,
        (SELECT count(*) FROM membership_applications WHERE status='PENDING') AS pending,
        (SELECT count(*) FROM membership_applications WHERE status='APPROVED') AS approved,
        (SELECT count(*) FROM membership_applications WHERE status='REJECTED') AS rejected`);
      assert.equal(Number(checks.tz_columns),7,`${label}: timestamp types`);
      for (const k of ['bad_dates','bad_hashes','over_capacity']) assert.equal(Number(checks[k]),0,`${label}: ${k}`);
      const applications = scenario==='DS-01' && variant==='applications';
      assert.deepEqual(['pending','approved','rejected'].map(k => Number(checks[k])),applications?[2,1,1]:[1,0,0],`${label}: applications`);
      console.log(`PASS ${label} (UTC + Asia/Ho_Chi_Minh)`);
    } finally { await client.end(); }
  }
  console.log('All 22 seed variants passed. DS-07/default remains installed.');
}
main().catch(error => { console.error('Seed check failed:',error.message); process.exitCode=1; });
