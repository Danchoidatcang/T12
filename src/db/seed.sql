-- Executed by seed.cjs, in the same transaction, after fixture users and admin exist.
-- Temporary tables seed_options and seed_users are provided by the runner.
-- No hard-coded database IDs. All data is synthetic.
INSERT INTO membership_applications (applicant_id,student_id,university_email,message)
SELECT id,'TEST-GUEST-002','guest2@student.example.edu',NULL FROM seed_users WHERE code='guest2';

-- DS-01 optional application-status list (TC-60).
INSERT INTO membership_applications (applicant_id,student_id,university_email,status,decided_by,decided_at)
SELECT u.id, CASE WHEN u.code='member1' THEN 'TEST-MEMBER-001' ELSE 'TEST-APP-' || u.code END, u.code || '@student.example.edu',
       CASE u.code WHEN 'guest3' THEN 'PENDING' WHEN 'member1' THEN 'APPROVED' ELSE 'REJECTED' END,
       CASE WHEN u.code='guest3' THEN NULL ELSE a.id END,
       CASE WHEN u.code='guest3' THEN NULL ELSE CURRENT_TIMESTAMP(0) END
FROM seed_users u CROSS JOIN seed_users a CROSS JOIN seed_options o
WHERE a.code='admin' AND o.scenario='DS-01' AND o.variant='applications' AND u.code IN ('guest3','member1','guest4');

-- Events are named by fixture code, not by database ID.
INSERT INTO events (created_by,name,description,start_time,place,capacity,status)
SELECT a.id, v.name, 'Synthetic fixture ' || o.scenario,
       CURRENT_TIMESTAMP(0) + v.offset_time, 'Test venue', v.capacity, v.status
FROM seed_users a CROSS JOIN seed_options o CROSS JOIN LATERAL (
  SELECT 'DS-02 Event' AS name, interval '2 days' AS offset_time, 50 AS capacity,'UPCOMING' AS status WHERE o.scenario='DS-02'
  UNION ALL SELECT 'DS-03 Event',interval '2 days',50,'UPCOMING' WHERE o.scenario='DS-03'
  UNION ALL SELECT 'DS-04 Cancelled',interval '2 days',10,'CANCELLED' WHERE o.scenario='DS-04'
  UNION ALL SELECT 'DS-05 Event',interval '-1 hour',10,'UPCOMING' WHERE o.scenario='DS-05'
  UNION ALL SELECT 'DS-06 Event',interval '2 days',40,CASE WHEN o.variant='cancelled' THEN 'CANCELLED' ELSE 'UPCOMING' END WHERE o.scenario='DS-06'
  UNION ALL SELECT 'DS-06 Other Event',interval '3 days',40,'UPCOMING' WHERE o.scenario='DS-06' AND o.variant='privacy'
  UNION ALL SELECT 'DS-07 Upcoming A',interval '2 days',10,'UPCOMING' WHERE o.scenario='DS-07' AND o.variant<>'no-events'
  UNION ALL SELECT 'DS-07 Upcoming B',interval '3 days',10,'UPCOMING' WHERE o.scenario='DS-07' AND o.variant<>'no-events'
  UNION ALL SELECT 'DS-07 Started',interval '-1 hour',10,'UPCOMING' WHERE o.scenario='DS-07' AND o.variant<>'no-events'
  UNION ALL SELECT 'DS-07 Cancelled',interval '4 days',10,'CANCELLED' WHERE o.scenario='DS-07' AND o.variant<>'no-events'
) v WHERE a.code='admin';

-- Bulk registrants are numbered synthetic Members, distinct from candidates.
INSERT INTO registrations (member_id,event_id,registered_at)
SELECT u.id,e.id,LEAST(CURRENT_TIMESTAMP(0),e.start_time - interval '2 hours')
FROM seed_users u CROSS JOIN events e CROSS JOIN seed_options o
WHERE u.code ~ '^bulk[0-9]+$' AND (
  (o.scenario='DS-02' AND e.name='DS-02 Event' AND CASE WHEN u.code ~ '^bulk[0-9]+$' THEN substring(u.code from 5)::integer ELSE NULL END <= o.reg_count) OR
  (o.scenario='DS-03' AND e.name='DS-03 Event' AND CASE WHEN u.code ~ '^bulk[0-9]+$' THEN substring(u.code from 5)::integer ELSE NULL END <= o.reg_count) OR
  (o.scenario='DS-04' AND e.name='DS-04 Cancelled' AND CASE WHEN u.code ~ '^bulk[0-9]+$' THEN substring(u.code from 5)::integer ELSE NULL END <= 3) OR
  (o.scenario='DS-05' AND e.name='DS-05 Event' AND CASE WHEN u.code ~ '^bulk[0-9]+$' THEN substring(u.code from 5)::integer ELSE NULL END <= CASE WHEN o.variant='empty' THEN 0 WHEN o.variant='unregistered' THEN 5 ELSE 4 END) OR
  (o.scenario='DS-06' AND e.name='DS-06 Event' AND CASE WHEN u.code ~ '^bulk[0-9]+$' THEN substring(u.code from 5)::integer ELSE NULL END <= CASE WHEN o.variant='privacy' THEN 11 ELSE 10 END)
);
INSERT INTO registrations (member_id,event_id,registered_at)
SELECT u.id,e.id,LEAST(CURRENT_TIMESTAMP(0),e.start_time - interval '2 hours')
FROM seed_users u CROSS JOIN events e CROSS JOIN seed_options o WHERE
  (o.scenario='DS-05' AND o.variant NOT IN ('empty','unregistered') AND u.code='member1' AND e.name='DS-05 Event') OR
  (o.scenario='DS-06' AND e.name='DS-06 Event' AND (u.code='member1' OR (u.code='member2' AND o.variant<>'privacy'))) OR
  (o.scenario='DS-06' AND o.variant='privacy' AND e.name='DS-06 Other Event' AND u.code='member2') OR
  (o.scenario='DS-07' AND o.variant NOT IN ('no-members','no-registrations','no-events') AND ((u.code='member1' AND e.name='DS-07 Upcoming A') OR (u.code='member2' AND e.name='DS-07 Started')));
INSERT INTO attendances (registration_id,status)
SELECT r.id,'PRESENT' FROM registrations r JOIN events e ON e.id=r.event_id WHERE e.name='DS-07 Started';
