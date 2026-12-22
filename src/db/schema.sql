-- ClubHub / PA5 / Task 1.2. PostgreSQL. Synthetic test data only.
CREATE TABLE IF NOT EXISTS users (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  full_name VARCHAR(100) NOT NULL CHECK (btrim(full_name) <> ''),
  email VARCHAR(255) NOT NULL CHECK (btrim(email) <> ''),
  password_hash VARCHAR(255) NOT NULL,
  status VARCHAR(10) NOT NULL DEFAULT 'GUEST' CHECK (status IN ('GUEST','MEMBER','CLUB_ADMIN')),
  student_id VARCHAR(20) UNIQUE,
  joined_at DATE,
  created_at TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
  CONSTRAINT ck_member_fields CHECK (status <> 'MEMBER' OR (student_id IS NOT NULL AND btrim(student_id) <> '' AND joined_at IS NOT NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_users_email_ci ON users (lower(email));
CREATE TABLE IF NOT EXISTS membership_applications (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  applicant_id INTEGER NOT NULL REFERENCES users(id),
  student_id VARCHAR(20) NOT NULL CHECK (btrim(student_id) <> ''),
  university_email VARCHAR(255) NOT NULL CHECK (btrim(university_email) <> ''),
  message TEXT,
  status VARCHAR(10) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','APPROVED','REJECTED')),
  submitted_at TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
  decided_by INTEGER REFERENCES users(id),
  decided_at TIMESTAMPTZ(0),
  CONSTRAINT ck_application_decision CHECK ((status='PENDING' AND decided_by IS NULL AND decided_at IS NULL) OR (status<>'PENDING' AND decided_by IS NOT NULL AND decided_at IS NOT NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_application_one_pending ON membership_applications (applicant_id) WHERE status='PENDING';
CREATE INDEX IF NOT EXISTS ix_application_applicant_latest ON membership_applications (applicant_id, submitted_at DESC);
CREATE INDEX IF NOT EXISTS ix_application_status_submitted ON membership_applications (status, submitted_at);
CREATE TABLE IF NOT EXISTS events (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_by INTEGER NOT NULL REFERENCES users(id),
  name VARCHAR(100) NOT NULL CHECK (btrim(name) <> ''),
  description TEXT,
  start_time TIMESTAMPTZ(0) NOT NULL,
  place VARCHAR(100) NOT NULL CHECK (btrim(place) <> ''),
  capacity INTEGER NOT NULL CHECK (capacity >= 1),
  status VARCHAR(10) NOT NULL DEFAULT 'UPCOMING' CHECK (status IN ('UPCOMING','CANCELLED')),
  created_at TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0)
);
CREATE INDEX IF NOT EXISTS ix_events_status_start ON events (status, start_time);
CREATE TABLE IF NOT EXISTS registrations (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  member_id INTEGER NOT NULL REFERENCES users(id),
  event_id INTEGER NOT NULL REFERENCES events(id),
  registered_at TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
  CONSTRAINT uq_registration_member_event UNIQUE (member_id,event_id)
);
CREATE INDEX IF NOT EXISTS ix_registrations_event ON registrations (event_id);
CREATE TABLE IF NOT EXISTS attendances (
  registration_id INTEGER PRIMARY KEY REFERENCES registrations(id) ON DELETE CASCADE,
  status VARCHAR(10) NOT NULL CHECK (status IN ('PRESENT','ABSENT')),
  marked_at TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0)
);
