-- Skema kalibrasi S0-04. Bukan migrasi produksi.
CREATE EXTENSION btree_gist;
CREATE TABLE policy (policy_id int PRIMARY KEY, version int NOT NULL, threshold_percent int NOT NULL);
CREATE TABLE team (team_id int PRIMARY KEY, version int NOT NULL);
CREATE TABLE member (member_id int PRIMARY KEY, team_id int NOT NULL REFERENCES team);
CREATE TABLE schedule (
    schedule_id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    member_id int NOT NULL REFERENCES member,
    starts date NOT NULL,
    ends date NOT NULL,
    active boolean NOT NULL,
    CHECK (ends >= starts),
    CONSTRAINT no_overlap EXCLUDE USING gist (
        member_id WITH =,
        daterange(starts, ends, '[]') WITH &&
    ) WHERE (active) DEFERRABLE INITIALLY IMMEDIATE
);
CREATE TABLE command (
    actor int NOT NULL,
    command_id uuid NOT NULL,
    payload_hash text NOT NULL,
    result text,
    PRIMARY KEY (actor, command_id)
);
CREATE TABLE outbox_event (event_id uuid PRIMARY KEY, kind text NOT NULL, command_id uuid NOT NULL);
CREATE TABLE outbox_task (
    consumer text NOT NULL,
    event_id uuid NOT NULL REFERENCES outbox_event,
    due_at timestamptz NOT NULL,
    PRIMARY KEY (consumer, event_id)
);

-- Data awal sintetis: tim Alpha 10 anggota, anggota 1-4 libur resmi; tim Beta hanya untuk tes urutan kunci.
INSERT INTO policy VALUES (1, 1, 50);
INSERT INTO team VALUES (1, 1), (2, 1);
INSERT INTO member SELECT g, 1 FROM generate_series(1, 10) g;
INSERT INTO member VALUES (11, 2);
INSERT INTO schedule (member_id, starts, ends, active)
SELECT g, DATE '2027-03-10', DATE '2027-03-12', true FROM generate_series(1, 4) g;
