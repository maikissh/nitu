use std::sync::{Condvar, Mutex, MutexGuard, PoisonError};
use std::time::Duration;

use serde::Serialize;
use tauri_plugin_updater::Update;

use crate::system::failure::Failure;

const INSTALL_TIMEOUT: Duration = Duration::from_secs(60);

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(tag = "status", rename_all = "camelCase")]
pub enum Download {
    Idle,
    Downloading { version: String, percent: Option<u8> },
    Ready { version: String },
    Failed { failure: Failure },
}

enum Stage<P> {
    Idle,
    Found {
        version: String,
        package: P,
    },
    Downloading {
        version: String,
        percent: Option<u8>,
    },
    Ready {
        version: String,
        package: P,
        bytes: Vec<u8>,
    },
    Installing {
        version: String,
    },
    Installed {
        version: String,
    },
    Failed(Failure),
}

pub struct Downloads<P = Update> {
    stage: Mutex<Stage<P>>,
    install_ended: Condvar,
}

impl<P> Default for Downloads<P> {
    fn default() -> Self {
        Self {
            stage: Mutex::new(Stage::Idle),
            install_ended: Condvar::new(),
        }
    }
}

impl<P> Downloads<P> {
    fn stage(&self) -> MutexGuard<'_, Stage<P>> {
        self.stage.lock().unwrap_or_else(PoisonError::into_inner)
    }

    pub fn keep(&self, found: Option<(String, P)>) {
        let mut stage = self.stage();
        if matches!(
            *stage,
            Stage::Downloading { .. }
                | Stage::Ready { .. }
                | Stage::Installing { .. }
                | Stage::Installed { .. }
        ) {
            return;
        }
        *stage = match found {
            Some((version, package)) => Stage::Found { version, package },
            None => Stage::Idle,
        };
    }

    pub fn start(&self, self_update: bool) -> Result<Option<P>, Failure> {
        if !self_update {
            return Err(Failure::UpdateNotAllowed);
        }
        let mut stage = self.stage();
        match std::mem::replace(&mut *stage, Stage::Idle) {
            Stage::Found { version, package } => {
                *stage = Stage::Downloading {
                    version,
                    percent: None,
                };
                Ok(Some(package))
            }
            busy @ (Stage::Downloading { .. }
            | Stage::Ready { .. }
            | Stage::Installing { .. }
            | Stage::Installed { .. }) => {
                *stage = busy;
                Ok(None)
            }
            other => {
                *stage = other;
                Err(Failure::UpdateNotFound)
            }
        }
    }

    pub fn advance(&self, received: u64, total: Option<u64>) -> Option<Download> {
        let mut stage = self.stage();
        let Stage::Downloading { percent, .. } = &mut *stage else {
            return None;
        };
        let reached = percent_of(received, total);
        if *percent == reached {
            return None;
        }
        *percent = reached;
        Some(status_of(&stage))
    }

    pub fn finish(&self, package: P, downloaded: Result<Vec<u8>, Failure>) -> Download {
        let mut stage = self.stage();
        if let Stage::Downloading { version, .. } = &*stage {
            *stage = match downloaded {
                Ok(bytes) => Stage::Ready {
                    version: version.clone(),
                    package,
                    bytes,
                },
                Err(failure) => Stage::Failed(failure),
            };
        }
        status_of(&stage)
    }

    pub fn install(
        &self,
        install: impl FnOnce(&P, &[u8]) -> Result<(), Failure>,
    ) -> Result<bool, Failure> {
        let (version, package, bytes) = {
            let mut stage = self.stage();
            match std::mem::replace(&mut *stage, Stage::Idle) {
                Stage::Ready {
                    version,
                    package,
                    bytes,
                } => {
                    *stage = Stage::Installing {
                        version: version.clone(),
                    };
                    (version, package, bytes)
                }
                other => {
                    let taken = matches!(
                        other,
                        Stage::Installing { .. } | Stage::Installed { .. }
                    );
                    *stage = other;
                    return if taken {
                        Ok(false)
                    } else {
                        Err(Failure::UpdateNotFound)
                    };
                }
            }
        };
        let installed = install(&package, &bytes);
        *self.stage() = match installed {
            Ok(()) => Stage::Installed { version },
            Err(_) => Stage::Ready {
                version,
                package,
                bytes,
            },
        };
        self.install_ended.notify_all();
        installed.map(|()| true)
    }

    pub fn install_if_downloaded(
        &self,
        install: impl FnOnce(&P, &[u8]) -> Result<(), Failure>,
    ) -> Result<bool, Failure> {
        match self.install(install) {
            Err(Failure::UpdateNotFound) => Ok(false),
            installed => installed,
        }
    }

    pub fn wait_for_install(&self) {
        drop(
            self.install_ended
                .wait_timeout_while(self.stage(), INSTALL_TIMEOUT, |stage| {
                    matches!(stage, Stage::Installing { .. })
                }),
        );
    }

    pub fn status(&self) -> Download {
        status_of(&self.stage())
    }
}

fn status_of<P>(stage: &Stage<P>) -> Download {
    match stage {
        Stage::Idle | Stage::Found { .. } => Download::Idle,
        Stage::Downloading { version, percent } => Download::Downloading {
            version: version.clone(),
            percent: *percent,
        },
        Stage::Ready { version, .. }
        | Stage::Installing { version }
        | Stage::Installed { version } => Download::Ready {
            version: version.clone(),
        },
        Stage::Failed(failure) => Download::Failed {
            failure: failure.clone(),
        },
    }
}

fn percent_of(received: u64, total: Option<u64>) -> Option<u8> {
    let total = total.filter(|&total| total > 0)?;
    Some((received.min(total).saturating_mul(100) / total) as u8)
}

#[cfg(test)]
mod tests {
    use std::sync::atomic::{AtomicBool, Ordering};
    use std::sync::mpsc::channel;
    use std::thread;

    use serde_json::{Value, json};

    use super::*;

    fn sent(download: Download) -> Value {
        serde_json::to_value(download).unwrap()
    }

    fn found(version: &str) -> Option<(String, &'static str)> {
        Some((version.to_owned(), "package"))
    }

    fn downloading() -> Downloads<&'static str> {
        let downloads = Downloads::default();
        downloads.keep(found("1.0.1"));
        downloads.start(true).unwrap();
        downloads
    }

    #[test]
    fn has_nothing_to_download_until_a_version_is_found() {
        let downloads = Downloads::<&str>::default();

        assert_eq!(sent(downloads.status()), json!({ "status": "idle" }));
        assert_eq!(downloads.start(true), Err(Failure::UpdateNotFound));
    }

    #[test]
    fn a_copy_that_does_not_update_itself_is_refused_and_keeps_the_version() {
        let downloads = Downloads::default();
        downloads.keep(found("1.0.1"));

        assert_eq!(downloads.start(false), Err(Failure::UpdateNotAllowed));
        assert_eq!(downloads.status(), Download::Idle);
        assert_eq!(downloads.start(true), Ok(Some("package")));
    }

    #[test]
    fn a_second_start_does_not_download_again() {
        let downloads = downloading();

        assert_eq!(downloads.start(true), Ok(None));

        downloads.finish("package", Ok(vec![1]));
        assert_eq!(downloads.start(true), Ok(None));
    }

    #[test]
    fn tells_the_percentage_only_when_it_changes() {
        let downloads = downloading();

        assert_eq!(
            sent(downloads.advance(80, Some(200)).unwrap()),
            json!({ "status": "downloading", "version": "1.0.1", "percent": 40 })
        );
        assert_eq!(downloads.advance(81, Some(200)), None);
        assert_eq!(
            sent(downloads.status()),
            json!({ "status": "downloading", "version": "1.0.1", "percent": 40 })
        );
    }

    #[test]
    fn has_no_percentage_without_the_size() {
        let downloads = downloading();

        assert_eq!(downloads.advance(80, None), None);
        assert_eq!(downloads.advance(90, Some(0)), None);
        assert_eq!(
            sent(downloads.status()),
            json!({ "status": "downloading", "version": "1.0.1", "percent": null })
        );
    }

    #[test]
    fn never_goes_over_a_hundred() {
        assert_eq!(percent_of(300, Some(200)), Some(100));
    }

    #[test]
    fn keeps_what_was_downloaded_ready_to_install() {
        let downloads = downloading();

        assert_eq!(
            sent(downloads.finish("package", Ok(vec![1, 2]))),
            json!({ "status": "ready", "version": "1.0.1" })
        );
        assert!(matches!(
            &*downloads.stage(),
            Stage::Ready { package: "package", bytes, .. } if bytes == &[1, 2]
        ));
    }

    fn ready() -> Downloads<&'static str> {
        let downloads = downloading();
        downloads.finish("package", Ok(vec![1, 2]));
        downloads
    }

    #[test]
    fn installs_what_was_downloaded_only_once() {
        let downloads = ready();

        let installed = downloads.install(|package, bytes| {
            assert_eq!((*package, bytes), ("package", [1, 2].as_slice()));
            assert_eq!(downloads.install(|_, _| panic!("twice")), Ok(false));
            assert_eq!(downloads.start(true), Ok(None));
            downloads.keep(None);
            assert!(matches!(downloads.status(), Download::Ready { .. }));
            Ok(())
        });

        assert_eq!(installed, Ok(true));
        assert_eq!(downloads.install(|_, _| panic!("twice")), Ok(false));
    }

    #[test]
    fn keeps_the_download_when_the_install_fails() {
        let downloads = ready();

        assert_eq!(
            downloads.install(|_, _| Err(Failure::UpdateUntrusted)),
            Err(Failure::UpdateUntrusted)
        );
        assert_eq!(
            downloads.status(),
            Download::Ready {
                version: "1.0.1".to_owned()
            }
        );
        assert_eq!(downloads.install(|_, _| Ok(())), Ok(true));
    }

    #[test]
    fn installs_nothing_before_the_download_ends() {
        for downloads in [Downloads::default(), downloading()] {
            let before = downloads.status();

            assert_eq!(
                downloads.install(|_, _| panic!("nothing to install")),
                Err(Failure::UpdateNotFound)
            );
            assert_eq!(downloads.status(), before);
        }
    }

    #[test]
    fn installs_on_quit_only_what_was_downloaded() {
        let found_only = Downloads::default();
        found_only.keep(found("1.0.1"));
        let failed = downloading();
        failed.finish("package", Err(Failure::UpdateUntrusted));

        for downloads in [Downloads::default(), found_only, downloading(), failed] {
            assert_eq!(
                downloads.install_if_downloaded(|_, _| panic!("nothing to install")),
                Ok(false)
            );
        }

        let downloads = ready();
        assert_eq!(
            downloads.install_if_downloaded(|package, bytes| {
                assert_eq!((*package, bytes), ("package", [1, 2].as_slice()));
                Ok(())
            }),
            Ok(true)
        );
        assert_eq!(
            downloads.install_if_downloaded(|_, _| panic!("twice")),
            Ok(false)
        );
    }

    #[test]
    fn does_not_install_on_quit_after_installing_to_restart() {
        let downloads = ready();
        downloads.install(|_, _| Ok(())).unwrap();

        downloads.wait_for_install();

        assert_eq!(
            downloads.install_if_downloaded(|_, _| panic!("twice")),
            Ok(false)
        );
    }

    #[test]
    fn tells_why_it_could_not_install_on_quit() {
        assert_eq!(
            ready().install_if_downloaded(|_, _| Err(Failure::UpdateUntrusted)),
            Err(Failure::UpdateUntrusted)
        );
    }

    #[test]
    fn waits_for_an_install_under_way_before_quitting() {
        let downloads = ready();
        let (started, has_started) = channel();
        let written = AtomicBool::new(false);

        thread::scope(|scope| {
            scope.spawn(|| {
                downloads.install(|_, _| {
                    started.send(()).unwrap();
                    thread::sleep(Duration::from_millis(100));
                    written.store(true, Ordering::SeqCst);
                    Ok(())
                })
            });
            has_started.recv().unwrap();

            downloads.wait_for_install();

            assert!(written.load(Ordering::SeqCst));
        });
    }

    #[test]
    fn a_later_search_does_not_replace_a_download() {
        let downloads = downloading();

        downloads.keep(found("1.0.2"));
        downloads.keep(None);
        downloads.finish("package", Ok(vec![1]));
        downloads.keep(found("1.0.2"));
        downloads.keep(None);

        assert_eq!(
            downloads.status(),
            Download::Ready {
                version: "1.0.1".to_owned()
            }
        );
    }

    #[test]
    fn says_why_it_failed_until_a_new_search() {
        let downloads = downloading();

        assert_eq!(
            sent(downloads.finish("package", Err(Failure::UpdateUntrusted))),
            json!({ "status": "failed", "failure": { "code": "updateUntrusted" } })
        );
        assert_eq!(downloads.start(true), Err(Failure::UpdateNotFound));

        downloads.keep(found("1.0.1"));
        assert_eq!(downloads.status(), Download::Idle);
        assert_eq!(downloads.start(true), Ok(Some("package")));
    }
}
