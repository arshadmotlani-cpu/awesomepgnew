-- Cross-room transfer meter readings: resident submissions, staff-verified old-room closing
-- and new-room opening. Append-only; no existing table or row is changed.
-- Reverse with: DROP TABLE room_transfer_meter_readings;

CREATE TABLE IF NOT EXISTS room_transfer_meter_readings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_change_request_id uuid NOT NULL REFERENCES room_change_requests (id) ON DELETE RESTRICT,
  room_id uuid NOT NULL REFERENCES rooms (id) ON DELETE RESTRICT,
  reading_kind text NOT NULL CHECK (reading_kind IN ('old_room_closing', 'new_room_opening')),
  source text NOT NULL CHECK (source IN ('resident', 'staff')),
  units numeric(10, 2) NOT NULL CHECK (units >= 0),
  photo_url text,
  reading_date date NOT NULL,
  recorded_by_id uuid NOT NULL,
  meter_log_id uuid REFERENCES meter_logs (id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS room_transfer_meter_readings_request_idx
  ON room_transfer_meter_readings (room_change_request_id, created_at);

COMMENT ON TABLE room_transfer_meter_readings IS
  'Append-only audit of cross-room transfer meter readings. A staff old_room_closing row is the verification.';
