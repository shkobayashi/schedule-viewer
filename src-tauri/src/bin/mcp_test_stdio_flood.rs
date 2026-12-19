//! Test helper: writes 1 MiB to stderr, then `READY\n` on stdout, then sends `ok` to localhost:port.

use std::env;
use std::io::{stderr, stdout, Write};
use std::net::TcpStream;

const STDERR_FLOOD_BYTES: usize = 1024 * 1024;

fn main() {
    let port: u16 = match env::args().nth(1) {
        Some(s) => match s.parse() {
            Ok(p) => p,
            Err(_) => std::process::exit(2),
        },
        None => std::process::exit(1),
    };

    let chunk = [b'x'; 65536];
    let mut remaining = STDERR_FLOOD_BYTES;
    while remaining > 0 {
        let n = remaining.min(chunk.len());
        stderr()
            .write_all(&chunk[..n])
            .expect("stderr write_all during flood");
        remaining -= n;
    }
    stderr().flush().expect("stderr flush");

    stdout().write_all(b"READY\n").expect("stdout write READY");
    stdout().flush().expect("stdout flush");

    let mut stream = TcpStream::connect(("127.0.0.1", port)).expect("tcp connect after READY");
    stream.write_all(b"ok").expect("tcp send ok");
}
