use super::*;

#[derive(Debug)]
pub(crate) enum Source {
    Npm {
        manifest: &'static str,
        lock: &'static str,
    },
    Archive {
        archive: Download,
        files: &'static [Download],
        notice: &'static str,
    },
}

#[derive(Debug)]
pub(crate) struct Download {
    pub(super) name: &'static str,
    pub(super) url: &'static str,
    pub(super) sha256: &'static str,
}

#[derive(Debug)]
pub(crate) struct Package {
    pub(super) id: &'static str,
    pub(super) version: &'static str,
    pub(super) source: Source,
}

pub(crate) const TYPESCRIPT: Package = Package {
    id: "typescript",
    version: "6.1.0",
    source: Source::Npm {
        manifest: include_str!("../../../packages/typescript/package.json"),
        lock: include_str!("../../../packages/typescript/package-lock.json"),
    },
};

pub(crate) const ANGULAR: Package = Package {
    id: "angular",
    version: "22.3.4",
    source: Source::Npm {
        manifest: include_str!("../../../packages/angular/package.json"),
        lock: include_str!("../../../packages/angular/package-lock.json"),
    },
};

pub(crate) const HTML: Package = Package {
    id: "html",
    version: "22.3.4",
    source: Source::Npm {
        manifest: include_str!("../../../packages/html/package.json"),
        lock: include_str!("../../../packages/html/package-lock.json"),
    },
};

pub(crate) const CSS: Package = Package {
    id: "css",
    version: "3.2.1",
    source: Source::Npm {
        manifest: include_str!("../../../packages/css/package.json"),
        lock: include_str!("../../../packages/css/package-lock.json"),
    },
};

pub(crate) const SCSS: Package = Package {
    id: "scss",
    version: "1.109.0",
    source: Source::Npm {
        manifest: include_str!("../../../packages/scss/package.json"),
        lock: include_str!("../../../packages/scss/package-lock.json"),
    },
};

pub(crate) const JAVA: Package = Package {
    id: "java",
    version: "1.64.0",
    source: Source::Archive {
        archive: Download {
            name: "download.tar.gz",
            url: "https://download.eclipse.org/jdtls/milestones/1.64.0/jdt-language-server-1.64.0-202612071418.tar.gz",
            sha256: "3621cbc4649c676873676bfde8bcf07bf3ed08da19e04bd98ab8aff5debdf6fd",
        },
        files: &[Download {
            name: "lombok.jar",
            url: "https://repo.maven.apache.org/maven2/org/projectlombok/lombok/1.18.48/lombok-1.18.48.jar",
            sha256: "85477a4655ebb2c074a9099cfb749be454449fee564d4282610df1b85f7c508b",
        }],
        notice: "Eclipse JDT Language Server 1.64.0: Eclipse Public License 2.0\nhttps://github.com/eclipse-jdtls/eclipse.jdt.ls\n\nProject Lombok 1.18.48: MIT License\nhttps://projectlombok.org/LICENSE\n",
    },
};

pub(super) const LANGUAGES: [(&str, &Package); 8] = [
    ("typescript", &TYPESCRIPT),
    ("javascript", &TYPESCRIPT),
    ("html", &HTML),
    ("css", &CSS),
    ("scss", &SCSS),
    ("angular", &ANGULAR),
    ("java", &JAVA),
    ("spring-boot", &JAVA),
];

impl Package {
    pub(crate) fn version(&self) -> &'static str {
        self.version
    }
}

pub(crate) fn package_folder(data_dir: &Path, package: &Package) -> PathBuf {
    data_dir.join(FOLDER).join(package.id)
}

pub(super) fn installed_version(data_dir: &Path, package: &Package) -> Option<String> {
    fs::read_to_string(package_folder(data_dir, package).join(VERSION_FILE))
        .ok()
        .map(|version| version.trim().to_owned())
}

pub(super) fn states(data_dir: &Path) -> Vec<PackageState> {
    LANGUAGES
        .iter()
        .map(|&(language, package)| PackageState {
            language,
            package: package.id,
            installed: installed_version(data_dir, package),
            version: package.version,
        })
        .collect()
}

pub(super) fn package_of(language: &str) -> Result<&'static Package, Failure> {
    LANGUAGES
        .iter()
        .find(|(id, _)| *id == language)
        .map(|&(_, package)| package)
        .ok_or(Failure::LanguageNotInstallable)
}

pub(super) fn chosen_languages(data_dir: &Path) -> Option<Vec<String>> {
    let data = fs::read(data_dir.join("data.json")).ok()?;
    let data: Value = serde_json::from_slice(&data).ok()?;
    Some(
        data["languages"]
            .as_array()
            .into_iter()
            .flatten()
            .filter_map(|language| language.as_str().map(str::to_owned))
            .collect(),
    )
}

pub(crate) fn is_ready(data_dir: &Path, language: &str) -> bool {
    let chosen = chosen_languages(data_dir).unwrap_or_default();
    chosen.iter().any(|other| other == language)
        && package_of(language).is_ok_and(|used| installed_version(data_dir, used).is_some())
}

pub(super) fn remove(data_dir: &Path, language: &str, close: &dyn Fn()) -> Result<(), Failure> {
    let package = package_of(language)?;
    let chosen = chosen_languages(data_dir).ok_or(Failure::DataUnreadable)?;
    let shared = chosen
        .iter()
        .filter(|other| *other != language)
        .any(|other| package_of(other).is_ok_and(|used| used.id == package.id));
    if shared {
        return Ok(());
    }
    let root = data_dir.join(FOLDER);
    if root.join(package.id).exists() {
        close();
    }
    discard(&root, package)
        .and_then(|discarded| {
            discarded.map_or(Ok(()), |old| busy::retry(|| fs::remove_dir_all(&old)))
        })
        .map_err(|error| Failure::UninstallFailed {
            cause: Box::new(reason(error)),
        })
}

pub fn remove_leftovers(data_dir: &Path) {
    let Ok(entries) = fs::read_dir(data_dir.join(FOLDER)) else {
        return;
    };
    for entry in entries.flatten() {
        let name = entry.file_name();
        let name = name.to_string_lossy();
        if name.starts_with(STAGING) || name.starts_with(DISCARDED) {
            let _ = fs::remove_dir_all(entry.path());
        }
    }
}
