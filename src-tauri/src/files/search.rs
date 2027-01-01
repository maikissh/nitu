use std::ffi::OsStr;
use std::fs::{self, File};
use std::io::Read;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Mutex, PoisonError};
use std::time::{Duration, Instant};

use ignore::gitignore::gitconfig_excludes_path;
use ignore::{DirEntry, WalkBuilder, WalkState};
use serde::Serialize;

use crate::system::failure::Failure;
use crate::files::folders;
use crate::git::repository::repository_root;

const MAX_MATCHES: usize = 2000;
const TIMEOUT: Duration = Duration::from_secs(15);
const MAX_SEARCHED_BYTES: u64 = 5 * 1024 * 1024;
const MAX_PREVIEW_CHARS: usize = 200;
const PREVIEW_LEAD_CHARS: usize = 40;
const ELLIPSIS: &str = "…";

static LATEST_SEARCH: AtomicU64 = AtomicU64::new(0);

#[derive(Debug, PartialEq, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum TextSearch {
    Finished {
        matches: Vec<TextMatch>,
        cut: Option<Cut>,
    },
    Cancelled,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Cut {
    Matches,
    Time,
}

#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TextMatch {
    path: String,
    line: usize,
    column: usize,
    length: usize,
    preview: String,
    preview_start: usize,
}

#[tauri::command]
pub async fn list_project_files(root: PathBuf) -> Result<Vec<String>, Failure> {
    in_background(move || list_files(&root, gitconfig_excludes_path().as_deref())).await
}

#[tauri::command]
pub async fn search_text(root: PathBuf, query: String, id: u64) -> Result<TextSearch, Failure> {
    let ticket = Ticket::take(&LATEST_SEARCH, id);
    in_background(move || {
        let deadline = Instant::now() + TIMEOUT;
        let global = gitconfig_excludes_path();
        search(&root, global.as_deref(), &query, deadline, &|| {
            ticket.is_outdated()
        })
    })
    .await
}

async fn in_background<T: Send + 'static>(
    work: impl FnOnce() -> Result<T, Failure> + Send + 'static,
) -> Result<T, Failure> {
    tauri::async_runtime::spawn_blocking(work)
        .await
        .map_err(|error| Failure::SearchFailed {
            cause: Box::new(Failure::system(error)),
        })?
}

#[derive(Clone, Copy)]
struct Ticket<'a> {
    latest: &'a AtomicU64,
    id: u64,
}

impl<'a> Ticket<'a> {
    fn take(latest: &'a AtomicU64, id: u64) -> Self {
        latest.fetch_max(id, Ordering::SeqCst);
        Self { latest, id }
    }

    fn is_outdated(self) -> bool {
        self.latest.load(Ordering::SeqCst) > self.id
    }
}

pub fn walker(root: &Path, global: Option<&Path>) -> Result<(PathBuf, WalkBuilder), Failure> {
    let root: PathBuf = root.components().collect();
    fs::read_dir(&root).map_err(|error| folders::describe(&error))?;
    let repository = repository_root(&root);
    let mut builder = WalkBuilder::new(&root);
    builder
        .hidden(false)
        .ignore(false)
        .git_global(false)
        .parents(repository.is_some())
        .require_git(repository.is_some())
        .follow_links(false)
        .filter_entry(|entry| entry.file_name() != OsStr::new(".git"));
    if let (Some(repository), Some(global)) = (repository, global.filter(|path| path.is_file())) {
        builder.current_dir(repository);
        let _ = builder.add_ignore(global);
    }
    Ok((root, builder))
}

fn file_path<'a>(root: &Path, entry: &'a DirEntry) -> Option<&'a str> {
    if !entry.file_type().is_some_and(|kind| kind.is_file()) {
        return None;
    }
    entry.path().strip_prefix(root).ok()?.to_str()
}

fn list_files(root: &Path, global: Option<&Path>) -> Result<Vec<String>, Failure> {
    let (root, builder) = walker(root, global)?;
    let files = Mutex::new(Vec::new());
    builder.build_parallel().run(|| {
        Box::new(|entry| {
            if let Ok(entry) = entry
                && let Some(path) = file_path(&root, &entry)
            {
                files
                    .lock()
                    .unwrap_or_else(PoisonError::into_inner)
                    .push(path.to_owned());
            }
            WalkState::Continue
        })
    });
    let mut files = files.into_inner().unwrap_or_else(PoisonError::into_inner);
    files.sort_unstable();
    Ok(files)
}

#[derive(Default)]
struct Found {
    matches: Vec<TextMatch>,
    cut: Option<Cut>,
}

fn search(
    root: &Path,
    global: Option<&Path>,
    query: &str,
    deadline: Instant,
    is_cancelled: &(dyn Fn() -> bool + Sync),
) -> Result<TextSearch, Failure> {
    let (root, builder) = walker(root, global)?;
    let needle = fold(query);
    let found = Mutex::new(Found::default());
    if !needle.is_empty() {
        builder.build_parallel().run(|| {
            Box::new(|entry| {
                if is_cancelled() {
                    return WalkState::Quit;
                }
                if Instant::now() >= deadline {
                    let mut found = found.lock().unwrap_or_else(PoisonError::into_inner);
                    found.cut.get_or_insert(Cut::Time);
                    return WalkState::Quit;
                }
                let Ok(entry) = entry else {
                    return WalkState::Continue;
                };
                let Some(path) = file_path(&root, &entry) else {
                    return WalkState::Continue;
                };
                let Some(text) = read_searchable(entry.path()) else {
                    return WalkState::Continue;
                };
                let matches = matches_in(path, &text, &needle);
                if matches.is_empty() {
                    return WalkState::Continue;
                }
                let mut found = found.lock().unwrap_or_else(PoisonError::into_inner);
                found.matches.extend(matches);
                if found.matches.len() <= MAX_MATCHES {
                    return WalkState::Continue;
                }
                found.matches.truncate(MAX_MATCHES);
                found.cut = Some(Cut::Matches);
                WalkState::Quit
            })
        });
    }
    if is_cancelled() {
        return Ok(TextSearch::Cancelled);
    }
    let Found { mut matches, cut } = found.into_inner().unwrap_or_else(PoisonError::into_inner);
    matches.sort_unstable_by(|a, b| (&a.path, a.line).cmp(&(&b.path, b.line)));
    Ok(TextSearch::Finished { matches, cut })
}

fn read_searchable(path: &Path) -> Option<String> {
    let mut bytes = Vec::new();
    File::open(path)
        .ok()?
        .take(MAX_SEARCHED_BYTES + 1)
        .read_to_end(&mut bytes)
        .ok()?;
    if bytes.len() as u64 > MAX_SEARCHED_BYTES || bytes.contains(&0) {
        return None;
    }
    String::from_utf8(bytes).ok()
}

fn fold(text: &str) -> String {
    if text.is_ascii() {
        return text.to_ascii_lowercase();
    }
    text.chars()
        .map(|char| char.to_lowercase().next().unwrap_or(char))
        .collect()
}

fn lines(text: &str) -> impl Iterator<Item = &str> {
    text.split('\n')
        .flat_map(|line| line.strip_suffix('\r').unwrap_or(line).split('\r'))
}

fn matches_in(path: &str, text: &str, needle: &str) -> Vec<TextMatch> {
    let text = text.strip_prefix('\u{feff}').unwrap_or(text);
    let folded = fold(text);
    if !folded.contains(needle) {
        return Vec::new();
    }
    let length = needle.chars().count();
    lines(text)
        .zip(lines(&folded))
        .enumerate()
        .filter_map(|(index, (line, folded))| {
            let position = folded.find(needle)?;
            let before = folded[..position].chars().count();
            Some(text_match(path, index + 1, line, before, length))
        })
        .take(MAX_MATCHES + 1)
        .collect()
}

fn text_match(path: &str, number: usize, line: &str, before: usize, length: usize) -> TextMatch {
    let start = byte_of_char(line, before);
    let end = start + byte_of_char(&line[start..], length);
    let total = before + line[start..].chars().count();
    let first = before
        .saturating_sub(PREVIEW_LEAD_CHARS)
        .min(total.saturating_sub(MAX_PREVIEW_CHARS));
    let from = byte_of_char(line, first);
    let to = from + byte_of_char(&line[from..], MAX_PREVIEW_CHARS);
    let lead = if from > 0 { ELLIPSIS } else { "" };
    let tail = if to < line.len() { ELLIPSIS } else { "" };
    TextMatch {
        path: path.to_owned(),
        line: number,
        column: utf16_length(&line[..start]),
        length: utf16_length(&line[start..end]),
        preview: format!("{lead}{}{tail}", &line[from..to]),
        preview_start: utf16_length(lead) + utf16_length(&line[from..start]),
    }
}

fn byte_of_char(text: &str, index: usize) -> usize {
    text.char_indices()
        .nth(index)
        .map_or(text.len(), |(byte, _)| byte)
}

fn utf16_length(text: &str) -> usize {
    text.encode_utf16().count()
}

#[cfg(test)]
mod tests {
    use std::sync::atomic::AtomicUsize;

    use super::*;
    use crate::system::temporary_dir::TemporaryDir;

    fn file(dir: &Path, name: &str, contents: impl AsRef<[u8]>) {
        let path = dir.join(name);
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(path, contents).unwrap();
    }

    fn native(path: &str) -> String {
        path.replace('/', std::path::MAIN_SEPARATOR_STR)
    }

    fn natives(paths: &[&str]) -> Vec<String> {
        paths.iter().map(|path| native(path)).collect()
    }

    fn later() -> Instant {
        Instant::now() + Duration::from_secs(60)
    }

    fn finished(root: &Path, query: &str) -> (Vec<TextMatch>, Option<Cut>) {
        match search(root, None, query, later(), &|| false).unwrap() {
            TextSearch::Finished { matches, cut } => (matches, cut),
            TextSearch::Cancelled => panic!("cancelled"),
        }
    }

    fn matched_paths(root: &Path) -> Vec<String> {
        finished(root, "needle")
            .0
            .into_iter()
            .map(|found| found.path)
            .collect()
    }

    fn assert_both_see(root: &Path, global: Option<&Path>, expected: &[&str]) {
        assert_eq!(list_files(root, global).unwrap(), natives(expected));
        let TextSearch::Finished { matches, .. } =
            search(root, global, "needle", later(), &|| false).unwrap()
        else {
            panic!("cancelled");
        };
        let paths: Vec<String> = matches.into_iter().map(|found| found.path).collect();
        assert_eq!(paths, natives(expected));
    }

    fn only_match(line: &str, query: &str) -> TextMatch {
        let mut matches = matches_in("a", line, &fold(query));
        assert_eq!(matches.len(), 1);
        matches.remove(0)
    }

    #[test]
    fn includes_hidden_files_and_skips_the_git_folder() {
        let dir = TemporaryDir::new();
        file(&dir.0, ".git/config", "needle");
        file(&dir.0, ".env", "needle");
        file(&dir.0, ".config/deep/a", "needle");
        file(&dir.0, "sub/.git/config", "needle");
        file(&dir.0, "worktree/.git", "needle");
        file(&dir.0, "b", "needle");

        assert_both_see(&dir.0, None, &[".config/deep/a", ".env", "b"]);
    }

    #[test]
    fn skips_what_git_ignores_in_a_repository() {
        let dir = TemporaryDir::new();
        file(&dir.0, ".git/info/exclude", "local-only\n");
        file(&dir.0, ".gitignore", "node_modules/\n*.log\n");
        file(&dir.0, "app/.gitignore", "!keep.log\nbuild/\n");
        for name in [
            "node_modules/lib/index.js",
            "debug.log",
            "local-only",
            "app/keep.log",
            "app/other.log",
            "app/build/out.js",
            "app/main.ts",
        ] {
            file(&dir.0, name, "needle");
        }

        assert_eq!(
            matched_paths(&dir.0),
            natives(&["app/keep.log", "app/main.ts"])
        );
        assert_eq!(
            list_files(&dir.0, None).unwrap(),
            natives(&[".gitignore", "app/.gitignore", "app/keep.log", "app/main.ts"])
        );
    }

    #[test]
    fn applies_the_rules_of_the_repository_to_a_subfolder_and_stops_there() {
        let dir = TemporaryDir::new();
        file(&dir.0, ".gitignore", "*.ts\n");
        file(&dir.0, "repo/.git/HEAD", "");
        file(&dir.0, "repo/.gitignore", "*.log\n");
        file(&dir.0, "repo/app/a.log", "needle");
        file(&dir.0, "repo/app/main.ts", "needle");

        assert_both_see(&dir.0.join("repo/app"), None, &["main.ts"]);
    }

    #[test]
    fn respects_gitignore_in_a_folder_outside_a_repository() {
        let dir = TemporaryDir::new();
        file(&dir.0, ".gitignore", "*.ts\n");
        file(&dir.0, "project/.gitignore", "dist/\n");
        file(&dir.0, "project/dist/a.js", "needle");
        file(&dir.0, "project/src/.gitignore", "*.tmp\n");
        file(&dir.0, "project/src/a.tmp", "needle");
        file(&dir.0, "project/src/main.ts", "needle");
        let project = dir.0.join("project");

        assert_eq!(matched_paths(&project), natives(&["src/main.ts"]));
        assert_eq!(
            list_files(&project, None).unwrap(),
            natives(&[".gitignore", "src/.gitignore", "src/main.ts"])
        );
    }

    #[test]
    fn skips_the_global_excludes_of_git_only_in_a_repository() {
        let dir = TemporaryDir::new();
        file(&dir.0, "global", "*.swp\n");
        file(&dir.0, "repo/.git/HEAD", "");
        file(&dir.0, "repo/app/a.swp", "needle");
        file(&dir.0, "repo/app/b", "needle");
        file(&dir.0, "plain/a.swp", "needle");
        let global = dir.0.join("global");

        assert_both_see(&dir.0.join("repo"), Some(&global), &["app/b"]);
        assert_both_see(&dir.0.join("plain"), Some(&global), &["a.swp"]);
    }

    #[test]
    fn does_not_skip_dot_ignore_files_that_git_does_not_read() {
        let dir = TemporaryDir::new();
        file(&dir.0, ".ignore", "a\n");
        file(&dir.0, "a", "needle");

        assert_eq!(matched_paths(&dir.0), ["a"]);
    }

    #[cfg(unix)]
    #[test]
    fn does_not_follow_links_inside_the_project() {
        use std::os::unix::fs::symlink;

        let dir = TemporaryDir::new();
        file(&dir.0, "outside/a", "needle");
        file(&dir.0, "project/b", "needle");
        let project = dir.0.join("project");
        symlink(dir.0.join("outside"), project.join("folder-link")).unwrap();
        symlink(dir.0.join("outside/a"), project.join("file-link")).unwrap();
        symlink(&project, project.join("loop")).unwrap();

        assert_both_see(&project, None, &["b"]);
    }

    #[cfg(unix)]
    #[test]
    fn walks_a_project_opened_through_a_link() {
        use std::os::unix::fs::symlink;

        let dir = TemporaryDir::new();
        file(&dir.0, "real/a", "needle");
        symlink(dir.0.join("real"), dir.0.join("linked")).unwrap();

        assert_both_see(&dir.0.join("linked"), None, &["a"]);
    }

    #[test]
    fn fails_for_a_folder_that_does_not_exist() {
        let dir = TemporaryDir::new();
        let missing = dir.0.join("missing");

        assert_eq!(
            list_files(&missing, None).unwrap_err(),
            Failure::FolderMissing
        );
        assert_eq!(
            search(&missing, None, "a", later(), &|| false).unwrap_err(),
            Failure::FolderMissing
        );
    }

    #[test]
    fn finds_the_text_as_written_without_telling_cases_apart() {
        let dir = TemporaryDir::new();
        file(
            &dir.0,
            "a",
            "CAMIÓN año\ncamion\nPINGÜINO AÑO\n[a-z].*\n",
        );
        let lines = |query: &str| -> Vec<usize> {
            finished(&dir.0, query)
                .0
                .iter()
                .map(|found| found.line)
                .collect()
        };

        assert_eq!(lines("camión"), [1]);
        assert_eq!(lines("Camion"), [2]);
        assert_eq!(lines("AñO"), [1, 3]);
        assert_eq!(lines("pingüino"), [3]);
        assert_eq!(lines("[a-z].*"), [4]);
        assert_eq!(lines(""), Vec::<usize>::new());
        assert_eq!(lines("año\ncamion"), Vec::<usize>::new());
    }

    #[test]
    fn gives_the_path_the_line_and_the_position_in_utf16_units() {
        let dir = TemporaryDir::new();
        file(&dir.0, "src/a.ts", "\u{feff}uno\r\ndos\r🙂 Ñu 🙂Ñu\n");

        assert_eq!(
            finished(&dir.0, "ñu").0,
            [TextMatch {
                path: native("src/a.ts"),
                line: 3,
                column: 3,
                length: 2,
                preview: "🙂 Ñu 🙂Ñu".to_owned(),
                preview_start: 3,
            }]
        );
        assert_eq!(finished(&dir.0, "uno").0[0].column, 0);
    }

    #[test]
    fn keeps_the_position_when_lowercase_takes_other_bytes() {
        let found = only_match("İİ ẞ Ω x", "x");

        assert_eq!((found.column, found.length), (7, 1));
        assert_eq!(only_match("a 🙂b", "🙂B").length, 3);
    }

    #[test]
    fn counts_the_lines_the_way_the_editor_does() {
        let lines: Vec<&str> = lines("a\r\nb\rc\nd\r\r\ne\n").collect();

        assert_eq!(lines, ["a", "b", "c", "d", "", "e", ""]);
    }

    #[test]
    fn cuts_a_long_line_around_the_match() {
        let middle = only_match(&format!("{}hit{}", "á".repeat(500), "b".repeat(500)), "HIT");
        assert_eq!(middle.column, 500);
        assert_eq!(
            middle.preview,
            format!("…{}hit{}…", "á".repeat(40), "b".repeat(157))
        );
        assert_eq!(middle.preview_start, 41);

        let start = only_match(&format!("hit{}", "b".repeat(500)), "hit");
        assert_eq!(start.preview, format!("hit{}…", "b".repeat(197)));
        assert_eq!(start.preview_start, 0);

        let end = only_match(&format!("{}hit", "a".repeat(500)), "hit");
        assert_eq!(end.preview, format!("…{}hit", "a".repeat(197)));
        assert_eq!(end.preview_start, 198);

        let whole = only_match(&"a".repeat(200), &"a".repeat(200));
        assert_eq!(whole.preview, "a".repeat(200));

        let huge = only_match(&"a".repeat(500), &"a".repeat(300));
        assert_eq!(huge.length, 300);
        assert_eq!(huge.preview, format!("{}…", "a".repeat(200)));
    }

    #[test]
    fn stops_at_the_limit_of_matches_and_says_it() {
        let dir = TemporaryDir::new();
        file(&dir.0, "a", "needle\n".repeat(MAX_MATCHES));

        let (matches, cut) = finished(&dir.0, "needle");
        assert_eq!((matches.len(), cut), (MAX_MATCHES, None));

        file(&dir.0, "b", "needle\n");
        let (matches, cut) = finished(&dir.0, "needle");
        assert_eq!((matches.len(), cut), (MAX_MATCHES, Some(Cut::Matches)));
    }

    #[test]
    fn stops_when_the_time_runs_out_and_says_it() {
        let dir = TemporaryDir::new();
        file(&dir.0, "a", "needle");

        let result = search(&dir.0, None, "needle", Instant::now(), &|| false).unwrap();

        assert_eq!(
            result,
            TextSearch::Finished {
                matches: Vec::new(),
                cut: Some(Cut::Time),
            }
        );
        assert_eq!(TIMEOUT, Duration::from_secs(15));
    }

    #[test]
    fn skips_files_over_the_size_limit_binaries_and_other_encodings() {
        let dir = TemporaryDir::new();
        let mut bytes = b"needle".to_vec();
        bytes.resize(MAX_SEARCHED_BYTES as usize, b' ');
        file(&dir.0, "limit", &bytes);
        bytes.push(b' ');
        file(&dir.0, "over", &bytes);
        file(&dir.0, "binary", b"needle\0");
        file(&dir.0, "latin1", b"needle a\xf1o");
        file(&dir.0, "text", "needle");

        assert_eq!(matched_paths(&dir.0), ["limit", "text"]);
        assert_eq!(list_files(&dir.0, None).unwrap().len(), 5);
    }

    #[test]
    fn cancels_the_searches_older_than_the_newest_one() {
        let latest = AtomicU64::new(0);

        let first = Ticket::take(&latest, 10);
        assert!(!first.is_outdated());
        let second = Ticket::take(&latest, 11);
        assert!(first.is_outdated());
        assert!(!second.is_outdated());
        assert!(Ticket::take(&latest, 9).is_outdated());
        assert!(!second.is_outdated());
    }

    #[test]
    fn stops_walking_once_a_search_is_cancelled() {
        let dir = TemporaryDir::new();
        for number in 0..500 {
            file(&dir.0, &format!("{number}"), "needle");
        }
        let calls = AtomicUsize::new(0);

        let result = search(&dir.0, None, "needle", later(), &|| {
            calls.fetch_add(1, Ordering::SeqCst) >= 5
        })
        .unwrap();

        assert_eq!(result, TextSearch::Cancelled);
        assert!(calls.load(Ordering::SeqCst) < 100);
    }
}
