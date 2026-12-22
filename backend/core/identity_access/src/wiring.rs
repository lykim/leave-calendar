//! Konstruktor dan factory DI. Hanya modul ini yang boleh menyebut port pada tanda tangan publik;
//! hanya launchers yang boleh memakainya (ditegakkan arch-check).

use crate::application::WebSessions;
use crate::contracts::AccessError;
use crate::domain;
use crate::outport::{Clock, SessionStore};

struct Service<S, C> {
    store: S,
    clock: C,
}

impl<S: SessionStore, C: Clock> WebSessions for Service<S, C> {
    async fn authenticate(&self, token: &str) -> Result<String, AccessError> {
        let found = self
            .store
            .find_web_session(token)
            .await
            .map_err(|_| AccessError::Unavailable)?;
        match found {
            Some(session) if domain::usable(&session, self.clock.now_epoch_seconds()) => {
                Ok(session.member_id)
            }
            _ => Err(AccessError::Unauthenticated),
        }
    }
}

pub fn web_sessions(store: impl SessionStore, clock: impl Clock) -> impl WebSessions {
    Service { store, clock }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::outport::{SessionRecord, StoreUnavailable};
    use std::pin::pin;
    use std::task::{Context, Poll, Waker};

    // Port palsu selalu siap, jadi satu kali poll cukup; core tidak boleh memakai runtime.
    fn now<T>(future: impl Future<Output = T>) -> T {
        match pin!(future).poll(&mut Context::from_waker(Waker::noop())) {
            Poll::Ready(value) => value,
            Poll::Pending => panic!("belum siap"),
        }
    }

    struct Store(Result<Option<i64>, ()>);
    impl SessionStore for Store {
        async fn find_web_session(
            &self,
            _: &str,
        ) -> Result<Option<SessionRecord>, StoreUnavailable> {
            let found = self.0.map_err(|_| StoreUnavailable)?;
            Ok(found.map(|at| SessionRecord {
                member_id: "anggota".into(),
                member_active: true,
                revoked: false,
                issued_at: at,
                last_seen_at: at,
            }))
        }
    }

    struct At(i64);
    impl Clock for At {
        fn now_epoch_seconds(&self) -> i64 {
            self.0
        }
    }

    fn authenticate(store: Store, clock: i64) -> Result<String, AccessError> {
        now(web_sessions(store, At(clock)).authenticate("token"))
    }

    #[test]
    fn uses_the_injected_clock() {
        assert_eq!(
            authenticate(Store(Ok(Some(100))), 160),
            Ok("anggota".into())
        );
        assert_eq!(
            authenticate(Store(Ok(Some(100))), 100_000),
            Err(AccessError::Unauthenticated)
        );
    }

    #[test]
    fn unknown_token_and_store_failure_differ() {
        assert_eq!(
            authenticate(Store(Ok(None)), 0),
            Err(AccessError::Unauthenticated)
        );
        assert_eq!(
            authenticate(Store(Err(())), 0),
            Err(AccessError::Unavailable)
        );
    }
}
