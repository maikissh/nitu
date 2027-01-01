use super::*;

pub(super) enum Stop {
    Cancelled,
    Failed(Failure),
}

impl From<Failure> for Stop {
    fn from(failure: Failure) -> Self {
        Self::Failed(failure)
    }
}

impl From<io::Error> for Stop {
    fn from(error: io::Error) -> Self {
        Self::Failed(Failure::InstallFailed {
            cause: Box::new(error.into()),
        })
    }
}

#[derive(Default)]
pub(super) struct Job {
    pub(super) cancelled: bool,
    pub(super) child: Option<type_errors::Group>,
    pub(super) staging: PathBuf,
}

#[derive(Default)]
pub(super) struct Jobs {
    pub(super) closed: bool,
    pub(super) running: HashMap<&'static str, Job>,
}

#[derive(Clone, Default)]
pub struct Installs(pub(super) Arc<Mutex<Jobs>>);

impl Installs {
    pub(super) fn install(
        &self,
        root: &Path,
        package: &Package,
        path: &str,
        close: &dyn Fn(),
    ) -> Result<InstallResult, Failure> {
        let staging = root.join(format!("{STAGING}{}-{}", package.id, std::process::id()));
        {
            let mut jobs = lock(&self.0);
            if jobs.closed {
                return Ok(InstallResult::Cancelled);
            }
            if jobs.running.contains_key(package.id) {
                return Err(Failure::AlreadyInstalling);
            }
            let job = Job {
                staging: staging.clone(),
                ..Job::default()
            };
            jobs.running.insert(package.id, job);
        }
        let result = self
            .prepare(package, &staging, path)
            .and_then(|()| self.place(root, package, &staging, close));
        let _ = fs::remove_dir_all(&staging);
        lock(&self.0).running.remove(package.id);
        match result {
            Ok(()) => Ok(InstallResult::Installed),
            Err(Stop::Cancelled) => Ok(InstallResult::Cancelled),
            Err(Stop::Failed(failure)) => Err(failure),
        }
    }

    pub(super) fn prepare(&self, package: &Package, staging: &Path, path: &str) -> Result<(), Stop> {
        let _ = fs::remove_dir_all(staging);
        fs::create_dir_all(staging)?;
        match package.source {
            Source::Npm {
                manifest,
                lock: locked,
            } => {
                fs::write(staging.join("package.json"), manifest)?;
                fs::write(staging.join("package-lock.json"), locked)?;
                let args = [
                    "ci",
                    "--ignore-scripts",
                    "--global=false",
                    "--no-audit",
                    "--no-fund",
                    "--fetch-retries=1",
                    "--fetch-retry-mintimeout=1000",
                    "--fetch-retry-maxtimeout=5000",
                    "--fetch-timeout=60000",
                ];
                let (status, output) = self.run(package, "npm", &args, staging, path)?;
                if !status.success() {
                    return Err(npm_reason(&output).into());
                }
            }
            Source::Archive {
                ref archive,
                files,
                notice,
            } => {
                self.download(package, archive, staging, path)?;
                let args = ["-xzf", archive.name];
                let (status, output) = self.run(package, "tar", &args, staging, path)?;
                if !status.success() {
                    return Err(failed("tar", &output).into());
                }
                fs::remove_file(staging.join(archive.name))?;
                for file in files {
                    self.download(package, file, staging, path)?;
                }
                fs::write(staging.join(NOTICE_FILE), notice)?;
            }
        }
        fs::write(staging.join(VERSION_FILE), package.version)?;
        Ok(())
    }

    pub(super) fn download(
        &self,
        package: &Package,
        file: &Download,
        staging: &Path,
        path: &str,
    ) -> Result<(), Stop> {
        let args = [
            "--proto", "=https", "--tlsv1.2", "-fsSL", "-o", file.name, file.url,
        ];
        let (status, output) = self.run(package, "curl", &args, staging, path)?;
        if !status.success() {
            let offline = status.code().is_some_and(|code| NETWORK_EXITS.contains(&code));
            return Err(if offline {
                Failure::DownloadOffline
            } else {
                failed("curl", &output)
            }
            .into());
        }
        let args = checksum::arguments(file.name);
        let (status, output) = self.run(package, checksum::PROGRAM, &args, staging, path)?;
        if !status.success() {
            return Err(failed(checksum::PROGRAM, &output).into());
        }
        if checksum::read(&output).as_deref() != Some(file.sha256) {
            return Err(Failure::DownloadMismatch.into());
        }
        Ok(())
    }

    pub(super) fn run(
        &self,
        package: &Package,
        program: &str,
        args: &[&str],
        folder: &Path,
        path: &str,
    ) -> Result<(ExitStatus, String), Stop> {
        let found = programs::find(program, path).ok_or_else(|| Failure::ProgramNotFound {
            program: program.to_owned(),
        })?;
        let args = args.iter().map(|&arg| arg.to_owned()).collect();
        let line = programs::command_line(&found, args)?;
        let mut command = environment::command(line.program);
        command
            .args(line.args)
            .envs(line.env)
            .current_dir(folder)
            .env("PATH", path)
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());
        type_errors::in_own_group(&mut command);
        let (output, errors) = {
            let mut jobs = lock(&self.0);
            let job = running(&mut jobs, package)?;
            let mut child = type_errors::Group::spawn(&mut command)?;
            let pipes = (child.stdout.take(), child.stderr.take());
            job.child = Some(child);
            pipes
        };
        let output = read_in_background(output);
        let errors = read_in_background(errors);
        let status = loop {
            {
                let mut jobs = lock(&self.0);
                let job = running(&mut jobs, package)?;
                let Some(child) = job.child.as_mut() else {
                    return Err(Stop::Cancelled);
                };
                if let Some(status) = child.try_wait()? {
                    job.child = None;
                    break status;
                }
            }
            thread::sleep(WAIT_STEP);
        };
        let mut text = output.join().unwrap_or_default();
        text.push_str(&errors.join().unwrap_or_default());
        Ok((status, text))
    }

    pub(super) fn place(
        &self,
        root: &Path,
        package: &Package,
        staging: &Path,
        close: &dyn Fn(),
    ) -> Result<(), Stop> {
        let target = root.join(package.id);
        running(&mut lock(&self.0), package)?;
        if target.exists() {
            close();
        }
        let mut jobs = lock(&self.0);
        running(&mut jobs, package)?;
        let install_failed = |error| Failure::InstallFailed {
            cause: Box::new(reason(error)),
        };
        let discarded = discard(root, package).map_err(install_failed)?;
        if let Err(error) = busy::retry(|| fs::rename(staging, &target)) {
            if let Some(old) = &discarded {
                let _ = busy::retry(|| fs::rename(old, &target));
            }
            return Err(install_failed(error).into());
        }
        if let Some(old) = discarded {
            let _ = fs::remove_dir_all(old);
        }
        Ok(())
    }

    pub(super) fn cancel(&self, package: &Package) {
        if let Some(job) = lock(&self.0).running.get_mut(package.id) {
            stop(job);
        }
    }

    pub fn cancel_all(&self) {
        lock(&self.0).running.values_mut().for_each(stop);
    }

    pub fn close(&self) {
        let mut jobs = lock(&self.0);
        jobs.closed = true;
        for job in jobs.running.values_mut() {
            stop(job);
            let _ = fs::remove_dir_all(&job.staging);
        }
    }
}

pub(super) fn stop(job: &mut Job) {
    job.cancelled = true;
    if let Some(child) = job.child.take() {
        type_errors::kill_tree(child);
    }
}

pub(super) fn running<'a>(jobs: &'a mut Jobs, package: &Package) -> Result<&'a mut Job, Stop> {
    if jobs.closed {
        return Err(Stop::Cancelled);
    }
    jobs.running
        .get_mut(package.id)
        .filter(|job| !job.cancelled)
        .ok_or(Stop::Cancelled)
}

pub(super) fn discard(root: &Path, package: &Package) -> io::Result<Option<PathBuf>> {
    let target = root.join(package.id);
    if !target.exists() {
        return Ok(None);
    }
    let discarded = root.join(format!("{DISCARDED}{}-{}", package.id, std::process::id()));
    let _ = fs::remove_dir_all(&discarded);
    busy::retry(|| fs::rename(&target, &discarded))?;
    Ok(Some(discarded))
}

pub(super) fn reason(error: io::Error) -> Failure {
    if busy::is_busy(&error) {
        Failure::PackageInUse
    } else {
        error.into()
    }
}

pub(super) fn read_in_background(pipe: Option<impl Read + Send + 'static>) -> thread::JoinHandle<String> {
    thread::spawn(move || {
        let mut bytes = Vec::new();
        if let Some(mut pipe) = pipe {
            let _ = pipe.read_to_end(&mut bytes);
        }
        String::from_utf8_lossy(&bytes).into_owned()
    })
}

pub(super) fn failed(program: &str, output: &str) -> Failure {
    let reason = output
        .lines()
        .map(str::trim)
        .find(|line| !line.is_empty())
        .map_or(Failure::NoReason, Failure::system);
    Failure::ProgramFailed {
        program: program.to_owned(),
        cause: Box::new(reason),
    }
}

pub(super) fn npm_reason(output: &str) -> Failure {
    if output.contains("EINTEGRITY") {
        return Failure::DownloadMismatch;
    }
    if NETWORK_CODES.iter().any(|code| output.contains(code)) {
        return Failure::DownloadOffline;
    }
    if output.contains("ENOSPC") {
        return Failure::InstallDiskFull;
    }
    failed("npm", output)
}
