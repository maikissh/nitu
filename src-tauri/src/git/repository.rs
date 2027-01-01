use std::fs;
use std::path::{Path, PathBuf};

use ignore::gitignore::{Gitignore, GitignoreBuilder};

const GIT_NAME: &str = ".git";
const IGNORE_NAME: &str = ".gitignore";
pub const SHORT_HASH: usize = 7;

pub fn repository_root(folder: &Path) -> Option<&Path> {
    folder.ancestors().find(|dir| dir.join(GIT_NAME).exists())
}

pub fn current_branch(folder: &Path) -> Option<String> {
    let head = fs::read_to_string(git_dir(repository_root(folder)?)?.join("HEAD")).ok()?;
    let head = head.trim();
    match head.strip_prefix("ref:") {
        Some(reference) => {
            let reference = reference.trim();
            let branch = reference.strip_prefix("refs/heads/").unwrap_or(reference);
            Some(branch.to_owned()).filter(|name| !name.is_empty())
        }
        None => head.get(..SHORT_HASH).map(str::to_owned),
    }
}

#[derive(Default)]
pub struct IgnoreRules {
    matchers: Vec<Gitignore>,
    everything: bool,
}

impl IgnoreRules {
    pub fn for_folder(folder: &Path, global: Option<&Path>) -> Self {
        let mut rules = Self::default();
        let Some(root) = repository_root(folder) else {
            return rules;
        };
        if let Some(global) = global {
            rules.add(root, global);
        }
        if let Some(git_dir) = common_git_dir(root) {
            rules.add(root, &git_dir.join("info").join("exclude"));
        }
        let mut chain: Vec<&Path> = folder
            .ancestors()
            .take_while(|dir| dir.starts_with(root))
            .collect();
        chain.reverse();
        for dir in chain {
            if dir != root && rules.is_ignored(dir, true) {
                rules.everything = true;
                break;
            }
            rules.add(dir, &dir.join(IGNORE_NAME));
        }
        rules
    }

    pub fn is_ignored(&self, path: &Path, is_folder: bool) -> bool {
        if self.everything {
            return true;
        }
        self.matchers
            .iter()
            .rev()
            .map(|matcher| matcher.matched(path, is_folder))
            .find(|found| !found.is_none())
            .is_some_and(|found| found.is_ignore())
    }

    fn add(&mut self, root: &Path, file: &Path) {
        if !file.is_file() {
            return;
        }
        let mut builder = GitignoreBuilder::new(root);
        #[cfg(windows)]
        let _ = builder.case_insensitive(true);
        let _ = builder.add(file);
        if let Ok(matcher) = builder.build() {
            self.matchers.push(matcher);
        }
    }
}

pub fn git_dir(root: &Path) -> Option<PathBuf> {
    let git = root.join(GIT_NAME);
    if git.is_dir() {
        return Some(git);
    }
    let link = fs::read_to_string(git).ok()?;
    Some(root.join(link.strip_prefix("gitdir:")?.trim()))
}

pub fn common_git_dir(root: &Path) -> Option<PathBuf> {
    let git_dir = git_dir(root)?;
    Some(match fs::read_to_string(git_dir.join("commondir")) {
        Ok(common) => git_dir.join(common.trim()),
        Err(_) => git_dir,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::system::temporary_dir::TemporaryDir;

    fn file(dir: &Path, name: &str, contents: &str) {
        let path = dir.join(name);
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(path, contents).unwrap();
    }

    #[test]
    fn reads_the_branch_from_the_repository_root_or_a_subfolder() {
        let dir = TemporaryDir::new();
        file(&dir.0, ".git/HEAD", "ref: refs/heads/dev/dani\n");
        file(&dir.0, "src/a.txt", "");

        assert_eq!(current_branch(&dir.0).as_deref(), Some("dev/dani"));
        assert_eq!(current_branch(&dir.0.join("src")).as_deref(), Some("dev/dani"));
    }

    #[test]
    fn shows_the_short_commit_when_no_branch_is_checked_out() {
        let dir = TemporaryDir::new();
        file(&dir.0, ".git/HEAD", "a4ee0631234567890\n");

        assert_eq!(current_branch(&dir.0).as_deref(), Some("a4ee063"));
    }

    #[test]
    fn reads_the_branch_of_a_worktree() {
        let dir = TemporaryDir::new();
        file(&dir.0, "main/.git/worktrees/other/HEAD", "ref: refs/heads/other\n");
        file(&dir.0, "other/.git", "gitdir: ../main/.git/worktrees/other\n");

        assert_eq!(current_branch(&dir.0.join("other")).as_deref(), Some("other"));
    }

    #[test]
    fn has_no_branch_without_a_readable_head() {
        let dir = TemporaryDir::new();
        fs::create_dir_all(dir.0.join(".git")).unwrap();

        assert_eq!(current_branch(&dir.0), None);
    }
}
