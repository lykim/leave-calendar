//! 04-C sampai 04-G dan kontrol negatif K3, K4.

mod support;

use calibration_s0_04::leave::Publication;
use calibration_s0_04::uow::{Claim, CommitError, ConsumerMap, Error, UnitOfWork};
use calibration_s0_04::{app_local, flow, leave};
use sqlx::PgConnection;
use support::*;

async fn started<'c>(conn: &'c mut PgConnection, consumers: &'c ConsumerMap) -> UnitOfWork<'c> {
    let mut uow = UnitOfWork::begin(conn, consumers, DUE_AT).await.unwrap();
    assert_eq!(
        uow.claim(ACTOR, command(7), "isi").await.unwrap(),
        Claim::New
    );
    uow
}

/// Baris bisnis, event dan kedua tugas ditulis oleh transaksi yang sama, dengan isi yang benar.
async fn assert_one_event(observer: &mut PgConnection, event_id: uuid::Uuid) {
    let (id, kind, command_id): (uuid::Uuid, String, uuid::Uuid) =
        sqlx::query_as("SELECT event_id, kind, command_id FROM outbox_event")
            .fetch_one(&mut *observer)
            .await
            .unwrap();
    assert_eq!(
        (id, kind.as_str(), command_id),
        (event_id, "Uji", command(7))
    );
    let tasks: Vec<(String, uuid::Uuid)> =
        sqlx::query_as("SELECT consumer, event_id FROM outbox_task ORDER BY consumer")
            .fetch_all(&mut *observer)
            .await
            .unwrap();
    assert_eq!(
        tasks,
        vec![("C1".into(), event_id), ("C2".into(), event_id)]
    );
    let xmins: Vec<String> = sqlx::query_scalar(
        "SELECT xmin::text FROM schedule WHERE member_id = 5
         UNION ALL SELECT xmin::text FROM outbox_event
         UNION ALL SELECT xmin::text FROM outbox_task",
    )
    .fetch_all(observer)
    .await
    .unwrap();
    assert_eq!(xmins.len(), 4);
    assert!(
        xmins.iter().all(|x| *x == xmins[0]),
        "xmin berbeda: {xmins:?}"
    );
    println!("BUKTI xmin sama untuk 4 baris: {}", xmins[0]);
}

#[tokio::test]
async fn lokal_commit_1_1_2() {
    let db = Db::new().await;
    let (mut c, mut observer) = (db.connect().await, db.connect().await);
    let before = Counts::of(&mut observer).await;
    let consumers = consumers();
    let mut uow = started(&mut c, &consumers).await;
    let published = app_local::publish(
        &mut uow,
        Publication {
            team: ALPHA,
            member: 5,
            starts: DAY,
            ends: DAY,
        },
    )
    .await
    .unwrap();
    uow.commit().await.unwrap();

    assert_eq!(
        Counts::of(&mut observer).await.since(before),
        (1, 1, 2, 1, 1)
    );
    assert_one_event(&mut observer, published.event_id).await;
    db.drop().await;
}

#[tokio::test]
async fn lintas_modul_commit_1_1_2() {
    let db = Db::new().await;
    let (mut c, mut observer) = (db.connect().await, db.connect().await);
    let before = Counts::of(&mut observer).await;
    let consumers = consumers();
    let mut uow = started(&mut c, &consumers).await;
    let (read, published) = flow::publish(
        &mut uow,
        Publication {
            team: ALPHA,
            member: 5,
            starts: DAY,
            ends: DAY,
        },
    )
    .await
    .unwrap();
    uow.commit().await.unwrap();

    assert_eq!(
        read.txid, published.txid,
        "planning dan leave harus satu transaksi"
    );
    assert_eq!(read.backend_pid, published.backend_pid);
    println!(
        "BUKTI txid planning={} leave={} pid={}",
        read.txid, published.txid, read.backend_pid
    );
    assert_eq!(
        Counts::of(&mut observer).await.since(before),
        (1, 1, 2, 1, 1)
    );
    assert_one_event(&mut observer, published.event_id).await;
    db.drop().await;
}

#[tokio::test]
async fn peta_satu_konsumen_satu_tugas() {
    let db = Db::new().await;
    let (mut c, mut observer) = (db.connect().await, db.connect().await);
    let before = Counts::of(&mut observer).await;
    let consumers = ConsumerMap::from([("Uji", vec!["C9"])]);
    let mut uow = started(&mut c, &consumers).await;
    app_local::publish(
        &mut uow,
        Publication {
            team: ALPHA,
            member: 5,
            starts: DAY,
            ends: DAY,
        },
    )
    .await
    .unwrap();
    uow.commit().await.unwrap();

    assert_eq!(
        Counts::of(&mut observer).await.since(before),
        (1, 1, 1, 1, 1)
    );
    let consumer: String = sqlx::query_scalar("SELECT consumer FROM outbox_task")
        .fetch_one(&mut observer)
        .await
        .unwrap();
    assert_eq!(consumer, "C9");
    db.drop().await;
}

/// Anggota 1 sudah libur 10..12 Maret; 12..14 Maret beririsan pada tanggal inklusif.
#[tokio::test]
async fn benturan_tertunda_0_0_0() {
    let db = Db::new().await;
    let (mut c, mut observer) = (db.connect().await, db.connect().await);
    // Sequence tidak ikut rollback: jejak bahwa tugas sempat disisipkan sebelum COMMIT gagal.
    sqlx::raw_sql(
        "CREATE SEQUENCE tugas_disisipkan;
         CREATE FUNCTION catat_tugas() RETURNS trigger LANGUAGE plpgsql AS
         $$ BEGIN PERFORM nextval('tugas_disisipkan'); RETURN NEW; END $$;
         CREATE TRIGGER catat BEFORE INSERT ON outbox_task FOR EACH ROW EXECUTE FUNCTION catat_tugas();",
    )
    .execute(&mut observer)
    .await
    .unwrap();
    let before = Counts::of(&mut observer).await;
    let consumers = consumers();
    let mut uow = started(&mut c, &consumers).await;
    uow.defer_no_overlap().await.unwrap();
    flow::publish(
        &mut uow,
        Publication {
            team: ALPHA,
            member: 1,
            starts: "2027-03-12",
            ends: "2027-03-14",
        },
    )
    .await
    .expect("INSERT harus berhasil karena pemeriksaan ditunda");
    let error = uow.commit().await.expect_err("COMMIT harus gagal");

    let CommitError::Commit(sqlx::Error::Database(db_error)) = error else {
        panic!("harus gagal pada tahap COMMIT, bukan: {error:?}");
    };
    assert_eq!(db_error.code().as_deref(), Some("23P01"));
    assert_eq!(db_error.constraint(), Some("no_overlap"));
    println!("BUKTI COMMIT gagal: {db_error}");
    let inserted = scalar(
        &mut observer,
        "SELECT CASE WHEN is_called THEN last_value ELSE 0 END FROM tugas_disisipkan",
    )
    .await;
    assert_eq!(
        inserted, 2,
        "commit() harus menulis dua tugas sebelum COMMIT gagal"
    );
    println!("BUKTI tugas disisipkan lalu dibatalkan: {inserted}");
    assert_eq!(
        Counts::of(&mut observer).await.since(before),
        (0, 0, 0, 0, 0)
    );
    db.drop().await;
}

#[tokio::test]
async fn lokal_rollback_0_0_0() {
    let db = Db::new().await;
    let (mut c, mut observer) = (db.connect().await, db.connect().await);
    let before = Counts::of(&mut observer).await;
    let consumers = consumers();
    let mut uow = started(&mut c, &consumers).await;
    app_local::publish(
        &mut uow,
        Publication {
            team: ALPHA,
            member: 5,
            starts: DAY,
            ends: DAY,
        },
    )
    .await
    .unwrap();
    uow.write_outbox().await.unwrap();
    // Di dalam transaksi semuanya sudah ada.
    assert_eq!(Counts::of(uow.conn()).await.since(before), (1, 1, 2, 1, 1));
    uow.rollback().await.unwrap();

    assert_eq!(
        Counts::of(&mut observer).await.since(before),
        (0, 0, 0, 0, 0)
    );
    db.drop().await;
}

#[tokio::test]
async fn ulang_perintah() {
    let db = Db::new().await;
    let (mut c, mut observer) = (db.connect().await, db.connect().await);
    let consumers = consumers();
    let mut uow = started(&mut c, &consumers).await;
    app_local::publish(
        &mut uow,
        Publication {
            team: ALPHA,
            member: 5,
            starts: DAY,
            ends: DAY,
        },
    )
    .await
    .unwrap();
    uow.set_result("terbit").await.unwrap();
    // Komit berhasil; konfirmasinya dianggap hilang dan pemanggil mengirim ulang.
    uow.commit().await.unwrap();
    let committed = Counts::of(&mut observer).await;

    let mut retry = db.connect().await;
    let mut uow = UnitOfWork::begin(&mut retry, &consumers, DUE_AT)
        .await
        .unwrap();
    assert_eq!(
        uow.claim(ACTOR, command(7), "isi").await.unwrap(),
        Claim::Replay("terbit".into())
    );
    uow.commit().await.unwrap();
    assert_eq!(
        Counts::of(&mut observer).await.since(committed),
        (0, 0, 0, 0, 0)
    );

    let mut uow = UnitOfWork::begin(&mut retry, &consumers, DUE_AT)
        .await
        .unwrap();
    let different = uow.claim(ACTOR, command(7), "isi lain").await;
    assert!(
        matches!(different, Err(Error::CommandMismatch)),
        "{different:?}"
    );
    let write = leave::publish(&mut uow, 6, DAY, DAY).await;
    assert!(
        write.is_err(),
        "penulisan setelah CommandMismatch harus ditolak"
    );
    uow.rollback().await.unwrap();
    assert_eq!(
        Counts::of(&mut observer).await.since(committed),
        (0, 0, 0, 0, 0)
    );
    db.drop().await;
}

/// Kontrol negatif: tanpa penundaan, benturan muncul saat INSERT, bukan saat COMMIT.
#[tokio::test]
async fn k3_tanpa_deferred_gagal_saat_insert() {
    let db = Db::new().await;
    let mut c = db.connect().await;
    let consumers = consumers();
    let mut uow = started(&mut c, &consumers).await;
    let result = leave::publish(&mut uow, 1, "2027-03-12", "2027-03-14").await;
    let Err(Error::Database(sqlx::Error::Database(db_error))) = result else {
        panic!("INSERT harus langsung ditolak");
    };
    assert_eq!(db_error.code().as_deref(), Some("23P01"));
    uow.rollback().await.unwrap();
    db.drop().await;
}

/// Kontrol negatif: tanggal tidak beririsan tetap komit, jadi 04-E gagal karena benturannya.
#[tokio::test]
async fn k4_tanpa_irisan_komit_berhasil() {
    let db = Db::new().await;
    let (mut c, mut observer) = (db.connect().await, db.connect().await);
    let before = Counts::of(&mut observer).await;
    let consumers = consumers();
    let mut uow = started(&mut c, &consumers).await;
    uow.defer_no_overlap().await.unwrap();
    flow::publish(
        &mut uow,
        Publication {
            team: ALPHA,
            member: 1,
            starts: "2027-03-13",
            ends: "2027-03-14",
        },
    )
    .await
    .unwrap();
    uow.commit().await.unwrap();

    assert_eq!(
        Counts::of(&mut observer).await.since(before),
        (1, 1, 2, 1, 1)
    );
    db.drop().await;
}

/// F01: `COMMIT` pada transaksi batal dijawab `ROLLBACK` tanpa error; `commit()` tidak boleh `Ok`.
#[tokio::test]
async fn commit_pada_transaksi_batal_adalah_error() {
    let db = Db::new().await;
    let (mut c, mut observer) = (db.connect().await, db.connect().await);
    let before = Counts::of(&mut observer).await;
    let consumers = consumers();
    let mut uow = started(&mut c, &consumers).await;
    leave::publish(&mut uow, 1, "2027-03-12", "2027-03-14")
        .await
        .err()
        .expect("publish harus gagal 23P01");
    let error = uow.commit().await.expect_err("commit harus Err");
    let CommitError::Aborted(sqlx::Error::Database(db_error)) = error else {
        panic!("harus Aborted, bukan: {error:?}");
    };
    assert_eq!(db_error.code().as_deref(), Some("25P02"));
    assert_eq!(
        Counts::of(&mut observer).await.since(before),
        (0, 0, 0, 0, 0)
    );

    // Koneksi yang sama tetap bisa dipakai dan komit normal tidak terpengaruh.
    let mut uow = started(&mut c, &consumers).await;
    app_local::publish(
        &mut uow,
        Publication {
            team: ALPHA,
            member: 5,
            starts: DAY,
            ends: DAY,
        },
    )
    .await
    .unwrap();
    uow.commit().await.unwrap();
    assert_eq!(
        Counts::of(&mut observer).await.since(before),
        (1, 1, 2, 1, 1)
    );
    db.drop().await;
}

/// Setelah `Replay`, unit kerja tidak boleh menimbulkan efek apa pun.
#[tokio::test]
async fn replay_menolak_menulis() {
    let db = Db::new().await;
    let (mut c, mut observer) = (db.connect().await, db.connect().await);
    let consumers = consumers();
    let mut uow = started(&mut c, &consumers).await;
    app_local::publish(
        &mut uow,
        Publication {
            team: ALPHA,
            member: 5,
            starts: DAY,
            ends: DAY,
        },
    )
    .await
    .unwrap();
    uow.set_result("terbit").await.unwrap();
    uow.commit().await.unwrap();
    let committed = Counts::of(&mut observer).await;

    // Dua jalur: lewat kunci cakupan, dan langsung menulis tanpa kunci.
    for lewat_kunci in [true, false] {
        let mut uow = UnitOfWork::begin(&mut c, &consumers, DUE_AT).await.unwrap();
        assert_eq!(
            uow.claim(ACTOR, command(7), "isi").await.unwrap(),
            Claim::Replay("terbit".into())
        );
        let result = if lewat_kunci {
            app_local::publish(
                &mut uow,
                Publication {
                    team: ALPHA,
                    member: 6,
                    starts: DAY,
                    ends: DAY,
                },
            )
            .await
        } else {
            leave::publish(&mut uow, 6, DAY, DAY).await
        };
        let Err(Error::Database(sqlx::Error::Database(db_error))) = result else {
            panic!("penulisan setelah Replay harus ditolak (lewat_kunci={lewat_kunci})");
        };
        assert_eq!(db_error.code().as_deref(), Some("25006"));
        assert!(matches!(uow.commit().await, Err(CommitError::Aborted(_))));
        assert_eq!(
            Counts::of(&mut observer).await.since(committed),
            (0, 0, 0, 0, 0)
        );
    }
    db.drop().await;
}
