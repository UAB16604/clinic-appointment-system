CREATE TABLE users (
  id            integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email         text NOT NULL UNIQUE CHECK (email = lower(email)),
  name          text NOT NULL,
  role          text NOT NULL CHECK (role IN ('patient', 'doctor', 'admin')),
  password_hash text NOT NULL,
  active        boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE sessions (
  token_hash text PRIMARY KEY,
  user_id    integer NOT NULL REFERENCES users ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX sessions_user ON sessions (user_id);

CREATE TABLE doctors (
  user_id   integer PRIMARY KEY REFERENCES users ON DELETE CASCADE,
  specialty text NOT NULL,
  room      text NOT NULL
);

-- One working period per weekday. 1 is Monday and 7 is Sunday.
CREATE TABLE working_hours (
  doctor_id  integer NOT NULL REFERENCES doctors ON DELETE CASCADE,
  weekday    smallint NOT NULL CHECK (weekday BETWEEN 1 AND 7),
  start_time time NOT NULL,
  end_time   time NOT NULL,
  PRIMARY KEY (doctor_id, weekday),
  CHECK (end_time - start_time >= interval '30 minutes')
);

CREATE TABLE appointments (
  id         integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  doctor_id  integer NOT NULL REFERENCES doctors,
  patient_id integer NOT NULL REFERENCES users,
  day        date NOT NULL,
  time       time NOT NULL,
  reason     text NOT NULL,
  notes      text NOT NULL DEFAULT '',
  status     text NOT NULL DEFAULT 'booked' CHECK (status IN ('booked', 'completed', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- The database itself refuses double bookings, even when two people click at the same moment.
CREATE UNIQUE INDEX one_booking_per_doctor_slot ON appointments (doctor_id, day, time) WHERE status <> 'cancelled';
CREATE UNIQUE INDEX one_booking_per_patient_slot ON appointments (patient_id, day, time) WHERE status <> 'cancelled';
CREATE INDEX appointments_day ON appointments (day);
