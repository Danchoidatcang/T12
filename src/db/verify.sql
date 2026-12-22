-- Run in the test database after a successful seed. No changes are made.
SELECT status, count(*) FROM users GROUP BY status ORDER BY status;
SELECT status, count(*) FROM membership_applications GROUP BY status ORDER BY status;
SELECT e.id,e.name,
       CASE WHEN e.status='CANCELLED' THEN 'CANCELLED' WHEN e.start_time<=CURRENT_TIMESTAMP(0) THEN 'STARTED' ELSE 'UPCOMING' END AS effective_status,
       e.capacity,count(r.id) AS registered,
       count(a.registration_id) FILTER (WHERE a.status='PRESENT') AS present,
       e.capacity-count(r.id) AS free_slots
FROM events e LEFT JOIN registrations r ON r.event_id=e.id
LEFT JOIN attendances a ON a.registration_id=r.id GROUP BY e.id ORDER BY e.name;
SELECT count(*) FILTER (WHERE password_hash ~ '^\$2[aby]\$(1[0-9]|2[0-9]|3[01])\$') AS bcrypt_cost_at_least_10,
       count(*) AS total_users FROM users;
SELECT count(*) AS over_capacity_events FROM (
  SELECT e.id FROM events e JOIN registrations r ON r.event_id=e.id GROUP BY e.id HAVING count(*)>e.capacity
) violations;
