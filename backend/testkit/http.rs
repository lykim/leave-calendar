//! Permintaan HTTP minimal ke server yang dijalankan tes di thread lain.

use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::thread;
use std::time::{Duration, Instant};

/// Port loopback yang sedang bebas.
pub fn free_address() -> String {
    let listener = TcpListener::bind("127.0.0.1:0").expect("port bebas");
    listener.local_addr().expect("alamat").to_string()
}

/// GET dengan cookie sesi; mencoba lagi selama server belum mendengar. Mengembalikan respons utuh.
pub fn get_official(address: &str, token: &str, month: &str) -> String {
    // Batas waktu, bukan jumlah percobaan: di Windows satu koneksi yang ditolak bisa makan ~2 detik.
    let deadline = Instant::now() + Duration::from_secs(10);
    let mut stream = loop {
        match TcpStream::connect(address) {
            Ok(stream) => break stream,
            Err(error) => assert!(
                Instant::now() < deadline,
                "server tidak mendengar dalam 10 detik: {error}"
            ),
        }
        thread::sleep(Duration::from_millis(50));
    };
    stream
        .set_read_timeout(Some(Duration::from_secs(10)))
        .expect("batas baca");
    write!(
        stream,
        "GET /me/calendar/official?month={month} HTTP/1.1\r\nHost: {address}\r\n\
         Cookie: __Host-calendar={token}\r\nConnection: close\r\n\r\n"
    )
    .expect("kirim permintaan");
    let mut response = String::new();
    stream.read_to_string(&mut response).expect("baca respons");
    response
}
