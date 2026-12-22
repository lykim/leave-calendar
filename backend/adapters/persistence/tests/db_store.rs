//! Kueri adapter terhadap PostgreSQL sementara dengan skema migrasi yang sama.

#[path = "../../../testkit/db.rs"]
mod db;

use adapters_persistence::Database;
use db::{TestDb, execute};
use identity_access::outport::SessionStore;
use leave_calendar::contracts::{CalendarUnavailable, PersonalSchedule};
use leave_calendar::outport::OfficialScheduleRepository;

const SCHEMA: &str = include_str!("../migrations/0001_smoke_sprint0.sql");

const OWNER: &str = "00000000-0000-4000-8000-00000000000a";
const OTHER: &str = "00000000-0000-4000-8000-00000000000b";

const DATA: &str = "
INSERT INTO member VALUES ('00000000-0000-4000-8000-00000000000a', true),
                          ('00000000-0000-4000-8000-00000000000b', false);
INSERT INTO web_session VALUES
  (gen_random_uuid(), sha256('aktif'::bytea), '00000000-0000-4000-8000-00000000000a', 'web',
   to_timestamp(1000), to_timestamp(2000), NULL),
  (gen_random_uuid(), sha256('cabut'::bytea), '00000000-0000-4000-8000-00000000000b', 'web',
   to_timestamp(3000), to_timestamp(4000), to_timestamp(5000));
INSERT INTO official_schedule VALUES
  ('akhir-bulan-lalu', '00000000-0000-4000-8000-00000000000a', '2027-02-20', '2027-03-01', 'official'),
  ('awal-bulan-depan', '00000000-0000-4000-8000-00000000000a', '2027-03-31', '2027-04-05', 'official'),
  ('sebelum',          '00000000-0000-4000-8000-00000000000a', '2027-02-01', '2027-02-28', 'official'),
  ('sesudah',          '00000000-0000-4000-8000-00000000000a', '2027-04-01', '2027-04-02', 'official'),
  ('batal',            '00000000-0000-4000-8000-00000000000a', '2027-03-10', '2027-03-11', 'cancelled'),
  ('orang-lain',       '00000000-0000-4000-8000-00000000000b', '2027-03-10', '2027-03-11', 'official');
";

async fn database(with_schema: bool) -> (TestDb, Database) {
    let temporary = TestDb::create("calendar_store").await;
    if with_schema {
        execute(&temporary.url, SCHEMA).await;
        execute(&temporary.url, DATA).await;
    }
    let database = Database::connect(&temporary.url).await.expect("connect");
    (temporary, database)
}

type Fields = (String, bool, bool, i64, i64);

async fn session(database: &Database, token: &str) -> Option<Fields> {
    let record = database.find_web_session(token).await;
    record.ok().expect("penyimpanan tersedia").map(|r| {
        (
            r.member_id,
            r.member_active,
            r.revoked,
            r.issued_at,
            r.last_seen_at,
        )
    })
}

#[tokio::test]
async fn session_is_found_only_by_its_own_token() {
    let (temporary, database) = database(true).await;
    assert_eq!(
        session(&database, "aktif").await,
        Some((OWNER.into(), true, false, 1000, 2000))
    );
    assert_eq!(
        session(&database, "cabut").await,
        Some((OTHER.into(), false, true, 3000, 4000))
    );
    assert_eq!(session(&database, "tidak-ada").await, None);
    temporary.drop().await;
}

#[tokio::test]
async fn month_holds_only_own_official_schedules_that_overlap_it() {
    let (temporary, database) = database(true).await;
    let schedule = |id: &str, start: &str, end: &str| PersonalSchedule {
        schedule_id: id.into(),
        start_date: start.into(),
        end_date: end.into(),
    };
    assert_eq!(
        database.official_in_month(OWNER, "2027-03").await,
        Ok(vec![
            schedule("akhir-bulan-lalu", "2027-02-20", "2027-03-01"),
            schedule("awal-bulan-depan", "2027-03-31", "2027-04-05"),
        ])
    );
    temporary.drop().await;
}

#[tokio::test]
async fn query_failure_is_reported_as_unavailable() {
    let (temporary, database) = database(false).await;
    assert!(database.find_web_session("aktif").await.is_err());
    assert_eq!(
        database.official_in_month(OWNER, "2027-03").await,
        Err(CalendarUnavailable)
    );
    temporary.drop().await;
}
