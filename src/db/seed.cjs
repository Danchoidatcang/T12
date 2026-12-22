'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { Client } = require('pg');
const bcrypt = require('bcrypt');
require('dotenv').config({path: path.join(__dirname, '..', '.env')});
const variants = {
  'DS-01': ['default','applications'], 'DS-02': ['default','48','49','50'],
  'DS-03': ['default','10','44','45','46'], 'DS-04': ['default'],
  'DS-05': ['default','empty','unregistered'], 'DS-06': ['default','privacy','cancelled'],
  'DS-07': ['default','no-members','no-events','no-registrations']
};
const sql = name => fs.readFileSync(path.join(__dirname,name),'utf8');
const scenario = process.argv[2] || 'DS-07';
const variant = process.argv[3] || 'default';
const testPassword = 'Abc12345'; // public fixture credential, NOT for real accounts
function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing ${name} in .env`);
  return value;
}
async function main() {
  if (!variants[scenario]?.includes(variant)) throw new Error('Unknown dataset or variant; see db/README.md');
  const connectionString = required('DATABASE_URL');
  const url = new URL(connectionString);
  const database = decodeURIComponent(url.pathname.slice(1));
  if (!database.endsWith('_test') || process.env.ALLOW_TEST_RESET !== 'YES')
    throw new Error('Reset refused: use a dedicated *_test database and ALLOW_TEST_RESET=YES.');
  const adminEmail = required('ADMIN_EMAIL').trim().toLowerCase();
  const adminPassword = required('ADMIN_PASSWORD');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail) || adminEmail.length>255 || adminPassword.length<8 || Buffer.byteLength(adminPassword)>72 || adminPassword===testPassword)
    throw new Error('Set a valid admin email and a separate password (8+ characters, max 72 UTF-8 bytes).');
  const client = new Client({ connectionString });
  await client.connect();
  try {
    const check = await client.query('SELECT current_database() AS db');
    if (check.rows[0].db !== database || !check.rows[0].db.endsWith('_test')) throw new Error('Unexpected database');
    await client.query('BEGIN');
    await client.query("SET LOCAL search_path TO public; SET LOCAL TIME ZONE 'Asia/Ho_Chi_Minh'");
    // Rebuild only our five tables, without CASCADE. External dependencies cause rollback.
    await client.query('DROP TABLE IF EXISTS attendances, registrations, membership_applications, events, users');
    await client.query(sql('schema.sql'));
    await client.query('CREATE TEMP TABLE seed_users(code TEXT PRIMARY KEY,id INTEGER NOT NULL) ON COMMIT DROP; CREATE TEMP TABLE seed_options(scenario TEXT,variant TEXT,reg_count INTEGER) ON COMMIT DROP');
    const count = /^\d+$/.test(variant) ? Number(variant) : scenario==='DS-02' ? 49 : scenario==='DS-03' ? 10 : 0;
    await client.query('INSERT INTO seed_options VALUES ($1,$2,$3)',[scenario,variant,count]);
    const accounts = [];
    const add = (code,status='MEMBER',studentId=null,days=31,name=null) => accounts.push({code,status,studentId,days,name:name||`Test ${code}`,email:`${code}@example.edu`,password:testPassword});
    if (!(scenario==='DS-07' && variant==='no-members')) {
      add('member1','MEMBER','TEST-MEMBER-001',31,'Test User A');
      add('member2','MEMBER','TEST-MEMBER-002',31,'Test User B');
      if (scenario==='DS-07') add('member3','MEMBER','TEST-MEMBER-003',10,'Test User C');
    }
    add('guest1','GUEST'); add('guest2','GUEST');
    if (scenario==='DS-01' && variant==='applications') { add('guest3','GUEST'); add('guest4','GUEST'); }
    const bulk = scenario==='DS-02'||scenario==='DS-03' ? count : scenario==='DS-04' ? 3 : scenario==='DS-05' ? (variant==='empty'?0:variant==='unregistered'?5:4) : scenario==='DS-06' ? (variant==='privacy'?11:10) : 0;
    for(let i=1;i<=bulk;i++) add(`bulk${i}`,'MEMBER',`TEST-BULK-${i}`);
    if (scenario==='DS-02') for(let i=1;i<=18;i++) add(`candidate${i}`,'MEMBER',`TEST-CANDIDATE-${i}`);
    if (accounts.some(a=>a.email===adminEmail)) throw new Error('Admin email conflicts with fixture accounts');
    accounts.unshift({code:'admin',status:'CLUB_ADMIN',studentId:null,days:0,name:'Test Club Admin',email:adminEmail,password:adminPassword});
    for(const a of accounts) {
      const hash = await bcrypt.hash(a.password,10);
      const result = await client.query(`INSERT INTO users (full_name,email,password_hash,status,student_id,joined_at,created_at)
        VALUES ($1,$2,$3,$4,$5,CASE WHEN $6::integer IS NULL THEN NULL ELSE CURRENT_DATE-$6::integer END,CURRENT_TIMESTAMP(0)-interval '60 days') RETURNING id`,[a.name,a.email,hash,a.status,a.studentId,a.status==='MEMBER' ? a.days : null]);
      await client.query('INSERT INTO seed_users VALUES ($1,$2)',[a.code,result.rows[0].id]);
    }
    await client.query(sql('seed.sql'));
    await client.query('COMMIT');
    console.log(`Seed completed: ${scenario} / ${variant}`);
    const summary = await client.query(`SELECT (SELECT count(*) FROM users WHERE status='MEMBER') AS members,(SELECT count(*) FROM events) AS events,(SELECT count(*) FROM registrations) AS registrations,(SELECT count(*) FROM attendances WHERE status='PRESENT') AS present`);
    console.table(summary.rows);
  } catch(error) {
    await client.query('ROLLBACK').catch(()=>{});
    throw error;
  } finally { await client.end(); }
}
main().catch(error=>{ console.error('Seed failed:',error.message); process.exitCode=1; });
