use std::{error, fmt, io};

use serde::Serialize;

macro_rules! failures {
    ($($code:ident $({ $($field:ident: $kind:ty),+ })?,)+) => {
        #[derive(Clone, Debug, PartialEq, Serialize)]
        #[serde(tag = "code", rename_all = "camelCase", rename_all_fields = "camelCase")]
        pub enum Failure {
            $($code $({ $($field: $kind),+ })?,)+
        }

        #[cfg(test)]
        const CODES: &[(&str, &[&str])] = &[
            $((stringify!($code), &[$($(stringify!($field)),+)?]),)+
        ];
    };
}

failures! {
    System { detail: String },
    NoReason,

    NameInvalid,
    NameWithPath,
    NameTaken,
    NameCharacter { character: String },
    NameControlCharacter,
    NameReserved { name: String },
    NameEnding,
    NameTakenIn { name: String, place: String },
    FolderMissing,
    NotAFolder,
    NotAFile,
    ReadFolderDenied,
    ReadFolderFailed { cause: Box<Failure> },
    CreateDenied,
    CreateFailed { cause: Box<Failure> },
    RenameFailed { cause: Box<Failure> },
    EntryInUse { name: String },
    DuplicateFailed { cause: Box<Failure> },
    ProjectMissing,
    CannotMove,
    EntryGone { name: String },
    DestinationGone,
    MoveOutsideProject,
    MoveProjectFolder,
    MoveGit,
    MoveIntoItself { name: String },
    MoveAcrossDisks { name: String },
    MoveDenied { name: String },
    MoveFailed { name: String, cause: Box<Failure> },
    TrashNotRecyclable,
    TrashInUse,
    TrashDenied,
    TrashFailed { cause: Box<Failure> },
    NotTrashed,
    NoContainingFolder,
    OpenFolderFailed { cause: Box<Failure> },
    ReadFileFailed { cause: Box<Failure> },
    SaveDenied,
    DiskReadOnly,
    DiskFull,
    SaveFailed { cause: Box<Failure> },
    PreviewFailed,
    NoFonts,
    SearchFailed { cause: Box<Failure> },

    DataFolderMissing { cause: Box<Failure> },
    ReadDataFailed { cause: Box<Failure> },
    WriteDataFailed { cause: Box<Failure> },
    SetAsideDataFailed { cause: Box<Failure> },
    CheckDataFolderFailed { cause: Box<Failure> },
    CopyDataFailed { cause: Box<Failure> },
    DataUnreadable,
    ReadDraftsFailed { cause: Box<Failure> },
    WriteDraftFailed { cause: Box<Failure> },
    DeleteDraftFailed { cause: Box<Failure> },

    ProgramMissing { program: String },
    ProgramNotFound { program: String },
    ProgramFailed { program: String, cause: Box<Failure> },
    ProgramsNotFound { programs: Vec<String> },
    ArgumentNotSafe { argument: String },
    ArgumentsTooLong,
    ProgramNotOpened { program: String, cause: Box<Failure> },

    GitRunFailed { cause: Box<Failure> },
    ChangesUnreadable,
    ChangesFailed { cause: Box<Failure> },
    DiffFailed { cause: Box<Failure> },
    NotARepository,
    FileOutsideProject,

    RepositoryWithoutCommits,
    BranchNameInvalid,
    BranchExists { branch: String },
    BranchInUse { branch: String, path: String },
    BranchGone { branch: String },
    FolderExists { path: String },
    WorktreeFailed { cause: Box<Failure> },
    NotAWorktree,
    WorktreeLocked { reason: String },
    WorktreeHoldsRepository { path: String },
    WorktreeNotRemoved { cause: Box<Failure> },

    GithubOffline,
    GithubTimedOut,
    GithubRateLimited,
    GithubUnavailable,
    GithubError { detail: String },
    GithubNoSession,
    GithubNoScope,
    GhOutdated,
    GhUnreadable,
    GhRunFailed { cause: Box<Failure> },
    RepositoryNoAccess { repository: String },
    IssuesDisabled { repository: String },
    BoardNameMissing,
    BoardLinkNotAllowed,
    BoardGone,
    LabelNotCreated { label: String },
    IssueTitleLength { max: usize },
    IssueGone { number: u64 },
    IssueClosed { number: u64 },
    IssueNotAssigned { number: u64, cause: Box<Failure> },
    IssueNotClosed { number: u64, cause: Box<Failure> },

    HooksFailed { cause: Box<Failure> },
    AgentAlertsNotRemoved { agent: String, cause: Box<Failure> },
    AlertServerClosed,
    UnexpectedFormat,
    UnknownTerminal,
    TerminalWriteFailed { cause: Box<Failure> },
    TerminalTooMuchText,
    ProcessNotEnded,
    FolderInUse { programs: Vec<String> },
    WorkingFolderInvalid { path: String },

    DownloadOffline,
    DownloadMismatch,
    InstallDiskFull,
    InstallFailed { cause: Box<Failure> },
    UninstallFailed { cause: Box<Failure> },
    AlreadyInstalling,
    PackageInUse,
    LanguageNotInstallable,

    ServerGone,
    StartFailed { cause: Box<Failure> },
    PrepareFailed { cause: Box<Failure> },
    JavaDataKept { cause: Box<Failure> },
    TypescriptServerMissing,
    AngularServerMissing,
    JavaMissing { minimum: u32 },
    JavaTooOld { version: u32, minimum: u32 },
    JavaPackageMissing,
    JavaDependenciesOffline,

    CheckNotAllowed,
    CheckFailed { cause: Box<Failure> },
    NoTypescript,
    NoAngular,
    TypeConfigGone,
    TypescriptRunFailed { cause: Box<Failure> },
    TypescriptFailed { cause: Box<Failure> },
    AngularRunFailed { cause: Box<Failure> },
    AngularFailed { cause: Box<Failure> },
    WebCheckFailed { cause: Box<Failure> },
    WebCheckCrashed { cause: Box<Failure> },

    UpdateCheckFailed { cause: Box<Failure> },
    UpdateDownloadFailed { cause: Box<Failure> },
    UpdateInstallFailed { cause: Box<Failure> },
    UpdateUntrusted,
    UpdateNotAllowed,
    UpdateNotFound,

    ClipboardFailed { cause: Box<Failure> },

    SpellingUnavailable { cause: Box<Failure> },
}

impl Failure {
    pub fn system(detail: impl ToString) -> Self {
        Self::System {
            detail: detail.to_string(),
        }
    }
}

impl fmt::Display for Failure {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::UnexpectedFormat => formatter.write_str("unexpected file format"),
            Self::AlertServerClosed => formatter.write_str("the alert server is closed"),
            _ => write!(formatter, "{self:?}"),
        }
    }
}

impl error::Error for Failure {}

impl From<io::Error> for Failure {
    fn from(error: io::Error) -> Self {
        match error.downcast::<Failure>() {
            Ok(failure) => failure,
            Err(error) => Self::system(error),
        }
    }
}

impl From<Failure> for io::Error {
    fn from(failure: Failure) -> Self {
        io::Error::other(failure)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    const TEXTS: &str = include_str!("../../../src/app/texts/es/general/es_failures.ts");

    fn camel_case(name: &str) -> String {
        let mut letters = name.chars();
        letters
            .next()
            .map(|first| first.to_ascii_lowercase())
            .into_iter()
            .chain(letters)
            .collect()
    }

    fn text_of(code: &str) -> Option<&'static str> {
        let start = TEXTS.find(&format!("\n  {code}:"))? + 1;
        let entry = &TEXTS[start..];
        let end = entry
            .match_indices('\n')
            .map(|(at, _)| at)
            .find(|&at| {
                let next = &entry[at + 1..];
                next.starts_with('}') || (next.starts_with("  ") && !next.starts_with("   "))
            })
            .unwrap_or(entry.len());
        Some(&entry[..end])
    }

    #[test]
    fn every_code_has_its_text_with_its_data() {
        for (name, fields) in CODES {
            let code = camel_case(name);
            let text = text_of(&code).unwrap_or_else(|| panic!("«{code}» has no text"));
            for field in *fields {
                assert!(text.contains(field), "the text of «{code}» does not use «{field}»");
            }
        }
    }

    #[test]
    fn travels_as_a_code_and_its_data() {
        let failure = Failure::IssueNotClosed {
            number: 9,
            cause: Box::new(Failure::GithubOffline),
        };

        assert_eq!(
            serde_json::to_value(failure).unwrap(),
            json!({ "code": "issueNotClosed", "number": 9, "cause": { "code": "githubOffline" } })
        );
    }

    #[test]
    fn survives_a_trip_through_an_io_error() {
        let carried = io::Error::from(Failure::NotAFile);
        let foreign = io::Error::other("broken pipe");

        assert_eq!(Failure::from(carried), Failure::NotAFile);
        assert_eq!(Failure::from(foreign), Failure::system("broken pipe"));
    }
}
