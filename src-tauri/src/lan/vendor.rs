//! Discovery protocols of low-cost cameras and video recorders.
//!
//! Cheap cameras rarely announce themselves over mDNS, UPnP or ONVIF. Their setup apps find them with
//! a vendor "search" datagram that every device of the family answers on the local network. Each probe
//! here sends that one datagram, to the subnet broadcast address or to a multicast group, from an
//! ephemeral port like the probes of discover.rs, and decodes the answers. Nothing else is sent.
//!
//! A probe only reads what the device announces about itself. The P2P cloud ID of a camera is kept
//! to its public prefix: the full ID, with a default password, can give remote access to the stream.

use super::discover::{classify, clean, Recv, Subnet, RECV_BUF, RESEND_AFTER};
use crate::model::VendorInfo;
use socket2::{Domain, Protocol, Socket, Type};
use std::collections::HashMap;
use std::net::{Ipv4Addr, SocketAddrV4};
use tokio::net::UdpSocket;
use tokio::task::JoinSet;
use tokio::time::{sleep_until, Instant};
use tokio_util::sync::CancellationToken;

/// Hosts kept per probe.
const MAX_HOSTS: usize = 256;

/// Where a probe is sent.
#[derive(Debug, Clone, Copy)]
enum Dest {
    /// Subnet broadcast and limited broadcast, on this port.
    Broadcast(u16),
    /// Multicast group.
    Group(SocketAddrV4),
}

struct Probe {
    /// Protocol id read by the signature rules (`proto` matcher).
    proto: &'static str,
    dest: &'static [Dest],
    payload: fn() -> Vec<u8>,
    parse: fn(&[u8]) -> Option<VendorInfo>,
}

const PROBES: &[Probe] = &[
    Probe { proto: "pppp", dest: &[Dest::Broadcast(32108)], payload: pppp_search, parse: parse_pppp },
    Probe { proto: "dvrip", dest: &[Dest::Broadcast(34569)], payload: dvrip_search, parse: parse_dvrip },
];

/// Sends every probe and returns what each IP of the subnet answered.
pub(super) async fn run_vendor(
    local: Ipv4Addr,
    subnet: Subnet,
    deadline: Instant,
    cancel: &CancellationToken,
) -> HashMap<Ipv4Addr, Vec<VendorInfo>> {
    let mut jobs = JoinSet::new();
    for (i, _) in PROBES.iter().enumerate() {
        let cancel = cancel.clone();
        jobs.spawn(async move { run_probe(&PROBES[i], local, subnet, deadline, cancel).await });
    }
    let mut out: HashMap<Ipv4Addr, Vec<VendorInfo>> = HashMap::new();
    while let Some(r) = jobs.join_next().await {
        for (ip, info) in r.unwrap_or_default() {
            let list = out.entry(ip).or_default();
            if !list.contains(&info) {
                list.push(info);
            }
        }
    }
    out
}

/// UDP socket on `local:0` allowed to broadcast, sending multicast through `local` with TTL 1.
fn probe_socket(local: Ipv4Addr) -> std::io::Result<UdpSocket> {
    let sock = Socket::new(Domain::IPV4, Type::DGRAM, Some(Protocol::UDP))?;
    sock.set_nonblocking(true)?;
    sock.set_broadcast(true)?;
    sock.set_multicast_if_v4(&local)?;
    sock.set_multicast_ttl_v4(1)?;
    let _ = sock.set_multicast_loop_v4(false);
    sock.bind(&SocketAddrV4::new(local, 0).into())?;
    UdpSocket::from_std(sock.into())
}

async fn run_probe(
    probe: &Probe,
    local: Ipv4Addr,
    subnet: Subnet,
    deadline: Instant,
    cancel: CancellationToken,
) -> Vec<(Ipv4Addr, VendorInfo)> {
    let mut hosts: Vec<(Ipv4Addr, VendorInfo)> = Vec::new();
    let Ok(sock) = probe_socket(local) else { return hosts };
    let payload = (probe.payload)();
    let (mut next_send, mut sends_left) = (Instant::now(), 2u8);
    let mut buf = vec![0u8; RECV_BUF];
    let (mut packets, mut errors) = (0usize, 0u32);
    loop {
        tokio::select! {
            biased;
            _ = cancel.cancelled() => break,
            _ = sleep_until(deadline) => break,
            _ = sleep_until(next_send), if sends_left > 0 => {
                for d in probe.dest {
                    match *d {
                        Dest::Broadcast(port) => {
                            for to in [subnet.broadcast(), Ipv4Addr::BROADCAST] {
                                let _ = sock.send_to(&payload, SocketAddrV4::new(to, port)).await;
                            }
                        }
                        Dest::Group(group) => {
                            let _ = sock.send_to(&payload, group).await;
                        }
                    }
                }
                sends_left -= 1;
                next_send = Instant::now() + RESEND_AFTER;
            }
            r = sock.recv_from(&mut buf) => match classify(r, &buf, &mut packets, &mut errors) {
                Recv::Packet(ip, data) if subnet.contains(ip) => {
                    if let Some(info) = (probe.parse)(data) {
                        let known = hosts.iter().any(|(i, v)| *i == ip && *v == info);
                        if !known && hosts.len() < MAX_HOSTS {
                            hosts.push((ip, info));
                        }
                    }
                }
                Recv::Fatal => break,
                _ => {}
            },
        }
    }
    hosts
}

/// Printable ASCII field of a binary answer, without the NUL padding.
fn ascii(bytes: &[u8]) -> Option<String> {
    let end = bytes.iter().position(|&b| b == 0).unwrap_or(bytes.len());
    let s = std::str::from_utf8(&bytes[..end]).ok()?;
    s.bytes().all(|b| b.is_ascii_graphic()).then(|| clean(s)).flatten()
}

/* ------------------------------------------------------------------ */
/* PPPP (CS2 Network P2P), used by most cheap Wi-Fi cameras            */
/* ------------------------------------------------------------------ */

/// `MSG_LAN_SEARCH`: magic 0xF1, type 0x30, empty body.
fn pppp_search() -> Vec<u8> {
    vec![0xF1, 0x30, 0x00, 0x00]
}

/// `MSG_PUNCH_PKT` answer: magic 0xF1, type 0x41, body of 20 bytes holding the device ID
/// (8-byte prefix, 32-bit big-endian serial, 8-byte check code). Only the prefix is kept.
fn parse_pppp(data: &[u8]) -> Option<VendorInfo> {
    if data.len() < 24 || data[0] != 0xF1 || data[1] != 0x41 {
        return None;
    }
    let prefix = ascii(&data[4..12]).filter(|p| p.len() <= 8 && p.bytes().all(|b| b.is_ascii_alphanumeric()))?;
    Some(VendorInfo { proto: "pppp".into(), model: None, id: Some(prefix.to_ascii_uppercase()) })
}

/* ------------------------------------------------------------------ */
/* Xiongmai DVRIP (XMEye, NetSurveillance)                             */
/* ------------------------------------------------------------------ */

const DVRIP_SEARCH: u16 = 1530;
const DVRIP_SEARCH_REPLY: u16 = 1531;

/// 20-byte header: 0xFF, version 0, session 0, sequence 0, message `IPSEARCH_REQ` (1530), no body.
fn dvrip_search() -> Vec<u8> {
    let mut p = vec![0u8; 20];
    p[0] = 0xFF;
    p[14..16].copy_from_slice(&DVRIP_SEARCH.to_le_bytes());
    p
}

/// `IPSEARCH_RSP` (1531): header, then a JSON body whose `NetWork.NetCommon` object describes the device.
fn parse_dvrip(data: &[u8]) -> Option<VendorInfo> {
    if data.len() < 20 || data[0] != 0xFF || u16::from_le_bytes([data[14], data[15]]) != DVRIP_SEARCH_REPLY {
        return None;
    }
    let len = u32::from_le_bytes([data[16], data[17], data[18], data[19]]) as usize;
    let body = data.get(20..20 + len.min(data.len() - 20))?;
    let text = String::from_utf8_lossy(body);
    let json: serde_json::Value = serde_json::from_str(text.trim_end_matches(['\0', '\n', ' '])).ok()?;
    let common = json.get("NetWork.NetCommon")?;
    let field = |k: &str| common.get(k).and_then(|v| v.as_str()).and_then(clean);
    let model = field("DeviceType").or_else(|| field("HostName"));
    Some(VendorInfo { proto: "dvrip".into(), model, id: None })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pppp_answer_keeps_only_the_prefix() {
        let mut p = vec![0xF1, 0x41, 0x00, 0x14];
        p.extend_from_slice(b"VSTC\0\0\0\0");
        p.extend_from_slice(&123_456u32.to_be_bytes());
        p.extend_from_slice(b"ABCDE\0\0\0");
        let info = parse_pppp(&p).unwrap();
        assert_eq!((info.proto.as_str(), info.id.as_deref()), ("pppp", Some("VSTC")));
        assert!(parse_pppp(&p[..20]).is_none());
        p[4] = 0x01;
        assert!(parse_pppp(&p).is_none(), "control bytes are rejected");
        assert!(parse_pppp(&pppp_search()).is_none(), "our own query is not an answer");
    }

    #[test]
    fn dvrip_answer() {
        let body = br#"{ "NetWork.NetCommon" : { "DeviceType" : 7, "HostName" : "NVR", "MAC" : "00:12:41:aa:bb:cc" }, "Ret" : 100 }"#;
        let mut p = dvrip_search();
        p[14..16].copy_from_slice(&DVRIP_SEARCH_REPLY.to_le_bytes());
        p[16..20].copy_from_slice(&(body.len() as u32 + 1).to_le_bytes());
        p.extend_from_slice(body);
        p.push(0);
        let info = parse_dvrip(&p).unwrap();
        assert_eq!((info.proto.as_str(), info.model.as_deref()), ("dvrip", Some("NVR")));
        assert!(parse_dvrip(&dvrip_search()).is_none());
        assert!(parse_dvrip(&p[..30]).is_none(), "a cut body is not valid JSON");
    }
}
