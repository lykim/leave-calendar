//! Aturan bisnis. Privat bagi modul.

use crate::outport::SessionRecord;

// ADR-008-D.
const IDLE_SECONDS: i64 = 30 * 60;
const ABSOLUTE_SECONDS: i64 = 12 * 60 * 60;

pub(crate) fn usable(session: &SessionRecord, now: i64) -> bool {
    session.member_active
        && !session.revoked
        && now - session.last_seen_at < IDLE_SECONDS
        && now - session.issued_at < ABSOLUTE_SECONDS
}

#[cfg(test)]
mod tests {
    use super::*;

    const NOW: i64 = 1_000_000;

    fn session() -> SessionRecord {
        SessionRecord {
            member_id: "m".into(),
            member_active: true,
            revoked: false,
            issued_at: NOW - 60,
            last_seen_at: NOW - 60,
        }
    }

    #[test]
    fn fresh_session_is_usable() {
        assert!(usable(&session(), NOW));
    }

    #[test]
    fn revoked_session_is_not_usable() {
        assert!(!usable(
            &SessionRecord {
                revoked: true,
                ..session()
            },
            NOW
        ));
    }

    #[test]
    fn inactive_member_is_not_usable() {
        assert!(!usable(
            &SessionRecord {
                member_active: false,
                ..session()
            },
            NOW
        ));
    }

    #[test]
    fn idle_limit_is_thirty_minutes() {
        let idle = |seconds| SessionRecord {
            issued_at: NOW - seconds,
            last_seen_at: NOW - seconds,
            ..session()
        };
        assert!(usable(&idle(30 * 60 - 1), NOW));
        assert!(!usable(&idle(30 * 60), NOW));
    }

    #[test]
    fn absolute_limit_is_twelve_hours_even_when_active() {
        let aged = |seconds| SessionRecord {
            issued_at: NOW - seconds,
            ..session()
        };
        assert!(usable(&aged(12 * 3600 - 1), NOW));
        assert!(!usable(&aged(12 * 3600), NOW));
    }
}
