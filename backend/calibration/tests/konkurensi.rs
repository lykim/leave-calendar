//! 04-A, 04-B, ACV-04 dan kontrol negatif K1, K2.

mod support;

use std::time::{Duration, Instant};

use calibration_s0_04::leave::Publication;
use calibration_s0_04::planning::{self, Impact};
use calibration_s0_04::uow::{Claim, LOCK_TEAM, Lock, UnitOfWork};
use calibration_s0_04::{app_local, leave};
use support::*;
use tokio::sync::oneshot;

const HOLD: Duration = Duration::from_millis(500);

/// `first` memegang kunci lalu komit; `second` tertahan, lalu membaca ulang.
async fn race(first: i32, second: i32) {
    let db = Db::new().await;
    let (mut c1, mut c2, mut observer) =
        (db.connect().await, db.connect().await, db.connect().await);
    let (p1, p2, p3) = (
        pid(&mut c1).await,
        pid(&mut c2).await,
        pid(&mut observer).await,
    );
    assert!(
        p1 != p2 && p1 != p3 && p2 != p3,
        "tiga koneksi harus berbeda"
    );

    let consumers = consumers();
    let mut t1 = UnitOfWork::begin(&mut c1, &consumers, DUE_AT)
        .await
        .unwrap();
    assert_eq!(t1.claim(ACTOR, command(1), "a").await.unwrap(), Claim::New);
    t1.lock_scope(POLICY, &[ALPHA], &[first]).await.unwrap();

    let (before_lock_tx, before_lock_rx) = oneshot::channel();
    let second_task = {
        let mut c2 = c2;
        let consumers = consumers.clone();
        tokio::spawn(async move {
            let mut t2 = UnitOfWork::begin(&mut c2, &consumers, DUE_AT)
                .await
                .unwrap();
            let isolation: String = sqlx::query_scalar("SHOW transaction_isolation")
                .fetch_one(t2.conn())
                .await
                .unwrap();
            assert_eq!(isolation, "read committed");
            assert_eq!(t2.claim(ACTOR, command(2), "b").await.unwrap(), Claim::New);
            let before = planning::assess(&mut t2, ALPHA, DAY).await.unwrap().impact;
            before_lock_tx.send(before).unwrap();
            let started = Instant::now();
            t2.lock_scope(POLICY, &[ALPHA], &[second]).await.unwrap();
            let waited = started.elapsed();
            let after = planning::assess(&mut t2, ALPHA, DAY).await.unwrap().impact;
            // Memerlukan tinjauan: tidak menulis jadwal.
            t2.rollback().await.unwrap();
            (after, waited)
        })
    };

    let before = before_lock_rx.await.unwrap();
    assert_eq!(
        before,
        Impact {
            team_size: 10,
            official: 4,
            percent_after: 50,
            threshold: 50,
            needs_review: false
        }
    );

    let waiting = wait_until_blocked(&mut observer, p2, p1).await;
    assert_eq!(waiting.wait_event_type, "Lock");
    assert_eq!(
        waiting.query, LOCK_TEAM,
        "harus tertahan tepat di kunci tim"
    );
    assert!(!waiting.ungranted_locks.is_empty());

    tokio::time::sleep(HOLD).await;
    assert!(
        !second_task.is_finished(),
        "koneksi kedua harus masih menunggu"
    );
    app_local::publish(
        &mut t1,
        Publication {
            team: ALPHA,
            member: first,
            starts: DAY,
            ends: DAY,
        },
    )
    .await
    .unwrap();
    t1.commit().await.unwrap();

    let (after, waited) = second_task.await.unwrap();
    println!(
        "BUKTI pid holder={p1} waiter={p2} observer={p3}; {}/{} locks={:?}; waktu tunggu={}ms; query={}",
        waiting.wait_event_type,
        waiting.wait_event,
        waiting.ungranted_locks,
        waited.as_millis(),
        waiting.query
    );
    assert!(waited >= HOLD, "durasi tunggu {waited:?}");
    assert_eq!(
        after,
        Impact {
            team_size: 10,
            official: 5,
            percent_after: 60,
            threshold: 50,
            needs_review: true
        }
    );
    assert_eq!(schedules_of(&mut observer, first).await, 1);
    assert_eq!(schedules_of(&mut observer, second).await, 0);
    assert_eq!(
        scalar(&mut observer, "SELECT count(*) FROM schedule WHERE active").await,
        5
    );
    db.drop().await;
}

#[tokio::test]
async fn a_lalu_b_membaca_ulang() {
    race(5, 6).await;
}

#[tokio::test]
async fn b_lalu_a_membaca_ulang() {
    race(6, 5).await;
}

#[test]
fn ambang_harus_terlewati_bukan_sekadar_tercapai() {
    assert!(!Impact::of(10, 4, 50).needs_review);
    assert!(Impact::of(10, 5, 50).needs_review);
}

#[tokio::test]
async fn urutan_kunci_stabil() {
    let db = Db::new().await;
    let (mut holder, mut c2, mut probe) =
        (db.connect().await, db.connect().await, db.connect().await);
    let (holder_pid, waiter_pid) = (pid(&mut holder).await, pid(&mut c2).await);
    sqlx::raw_sql("BEGIN; SELECT * FROM team WHERE team_id = 1 FOR UPDATE")
        .execute(&mut holder)
        .await
        .unwrap();

    let task = tokio::spawn(async move {
        let consumers = consumers();
        let mut uow = UnitOfWork::begin(&mut c2, &consumers, DUE_AT)
            .await
            .unwrap();
        // Terbalik dan ganda.
        let locks = uow
            .lock_scope(POLICY, &[BETA, ALPHA, BETA], &[11, 5, 11])
            .await
            .unwrap();
        uow.rollback().await.unwrap();
        locks
    });

    wait_until_blocked(&mut probe, waiter_pid, holder_pid).await;
    // Tertahan di tim 1, jadi tim 2 belum boleh diambil.
    sqlx::raw_sql("BEGIN; SELECT * FROM team WHERE team_id = 2 FOR UPDATE NOWAIT; ROLLBACK")
        .execute(&mut probe)
        .await
        .expect("tim 2 sudah terkunci: urutan kunci mengikuti urutan pemanggil");
    sqlx::raw_sql("ROLLBACK")
        .execute(&mut holder)
        .await
        .unwrap();

    assert_eq!(
        task.await.unwrap(),
        vec![
            Lock::Policy(1),
            Lock::Team(1),
            Lock::Team(2),
            Lock::Member(5),
            Lock::Member(11)
        ]
    );
    db.drop().await;
}

#[tokio::test]
async fn cakupan_berubah_ditolak() {
    let db = Db::new().await;
    let mut c = db.connect().await;
    let consumers = consumers();
    let mut uow = UnitOfWork::begin(&mut c, &consumers, DUE_AT).await.unwrap();
    let result = uow.lock_scope(POLICY, &[ALPHA], &[11]).await;
    assert!(
        matches!(result, Err(calibration_s0_04::uow::Error::ScopeChanged)),
        "{result:?}"
    );
    uow.rollback().await.unwrap();
    db.drop().await;
}

/// Kontrol negatif: tanpa kunci tim, koneksi kedua tidak menunggu dan menghitung dari data lama.
#[tokio::test]
async fn k1_tanpa_kunci_tim_hasilnya_salah() {
    let db = Db::new().await;
    let (mut c1, mut c2) = (db.connect().await, db.connect().await);
    let consumers = consumers();
    let mut t1 = UnitOfWork::begin(&mut c1, &consumers, DUE_AT)
        .await
        .unwrap();
    t1.claim(ACTOR, command(1), "a").await.unwrap();
    t1.lock_scope(POLICY, &[ALPHA], &[5]).await.unwrap();
    leave::publish(&mut t1, 5, DAY, DAY).await.unwrap();

    // T1 sudah menulis tetapi belum komit.
    let mut t2 = UnitOfWork::begin(&mut c2, &consumers, DUE_AT)
        .await
        .unwrap();
    t2.lock_scope(POLICY, &[], &[]).await.unwrap();
    let wrong = planning::assess(&mut t2, ALPHA, DAY).await.unwrap().impact;
    t1.commit().await.unwrap();

    assert_eq!(
        (wrong.official, wrong.percent_after, wrong.needs_review),
        (4, 50, false)
    );
    t2.rollback().await.unwrap();
    db.drop().await;
}

/// Kontrol negatif: kunci dan hitung dalam satu statement menunggu, tetapi memakai snapshot lama.
#[tokio::test]
async fn k2_kunci_dan_hitung_satu_statement_hasilnya_salah() {
    let db = Db::new().await;
    let (mut c1, mut c2, mut observer) =
        (db.connect().await, db.connect().await, db.connect().await);
    let (p1, p2) = (pid(&mut c1).await, pid(&mut c2).await);
    let consumers = consumers();
    let mut t1 = UnitOfWork::begin(&mut c1, &consumers, DUE_AT)
        .await
        .unwrap();
    t1.claim(ACTOR, command(1), "a").await.unwrap();
    t1.lock_scope(POLICY, &[ALPHA], &[5]).await.unwrap();
    leave::publish(&mut t1, 5, DAY, DAY).await.unwrap();

    let task = tokio::spawn(async move {
        sqlx::raw_sql("BEGIN ISOLATION LEVEL READ COMMITTED")
            .execute(&mut c2)
            .await
            .unwrap();
        let count: i64 = sqlx::query_scalar(
            "SELECT (SELECT count(*) FROM schedule s JOIN member m USING (member_id)
                     WHERE m.team_id = t.team_id AND s.active
                       AND DATE '2027-03-10' BETWEEN s.starts AND s.ends)
             FROM team t WHERE t.team_id = 1 FOR UPDATE",
        )
        .fetch_one(&mut c2)
        .await
        .unwrap();
        sqlx::raw_sql("ROLLBACK").execute(&mut c2).await.unwrap();
        count
    });
    wait_until_blocked(&mut observer, p2, p1).await;
    t1.commit().await.unwrap();

    assert_eq!(
        task.await.unwrap(),
        4,
        "snapshot statement dibuat sebelum T1 komit"
    );
    assert_eq!(
        scalar(&mut observer, "SELECT count(*) FROM schedule WHERE active").await,
        5
    );
    db.drop().await;
}
