-- Skema Sprint 0 untuk smoke S0-07. Bukan skema final. Hanya struktur, tanpa baris data.
CREATE TABLE member (
    member_id uuid PRIMARY KEY,
    active boolean NOT NULL
);

CREATE TABLE official_schedule (
    schedule_id text PRIMARY KEY,
    member_id uuid NOT NULL REFERENCES member,
    starts date NOT NULL,
    ends date NOT NULL,
    status text NOT NULL CHECK (status IN ('official', 'cancelled')),
    CHECK (ends >= starts)
);

CREATE TABLE web_session (
    session_id uuid PRIMARY KEY,         -- ID publik, bukan rahasia
    token_digest bytea NOT NULL UNIQUE,  -- SHA-256; token asli tidak disimpan
    member_id uuid NOT NULL REFERENCES member,
    channel text NOT NULL CHECK (channel = 'web'),
    issued_at timestamptz NOT NULL,
    last_seen_at timestamptz NOT NULL,
    revoked_at timestamptz
);
