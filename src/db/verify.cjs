'use strict';
// Read-only verification of the seeded test database; no reset.
const fs = require('node:fs');
const path = require('node:path');
const { Client } = require('pg');
require('dotenv').config({path: path.join(__dirname, '..', '.env')});

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('Missing DATABASE_URL.');
  const db = decodeURIComponent(new URL(connectionString).pathname.slice(1));
  if (!db.endsWith('_test')) throw new Error('Use a dedicated *_test database.');
  const client = new Client({connectionString});
  await client.connect();
  try {
    const {rows} = await client.query('SELECT current_database() AS db');
    if (rows[0].db !== db) throw new Error('Unexpected database.');
    await client.query('BEGIN READ ONLY');
    await client.query('SET LOCAL search_path TO public');
    const result = await client.query(fs.readFileSync(path.join(__dirname, 'verify.sql'), 'utf8'));
    const results = Array.isArray(result) ? result : [result];
    for (const query of results) console.table(query.rows);
    const capacity = results[results.length - 1].rows[0];
    if (Number(capacity.over_capacity_events) !== 0) throw new Error('Capacity invariant failed.');
    await client.query('COMMIT');
    console.log('Verification queries completed; no over-capacity events.');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    await client.end();
  }
}

main().catch(error => {
  console.error('Verification failed:', error.message);
  process.exitCode = 1;
});
