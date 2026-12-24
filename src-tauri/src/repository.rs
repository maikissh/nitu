use std::fs;
use std::path::{Path, PathBuf};

use ignore::gitignore::{Gitignore, GitignoreBuilder};

const GIT_NAME: &str = ".git";
const IGNORE_NAME: &str = ".gitignore";

pub fn repository_root(folder: &Path) -> Option<&Path> {
    folder.ancestors().find(|dir| dir.join(GIT_NAME).exists())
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
        let _ = builder.add(file);
        if let Ok(matcher) = builder.build() {
            self.matchers.push(matcher);
        }
    }
}

fn common_git_dir(root: &Path) -> Option<PathBuf> {
    let git = root.join(GIT_NAME);
    if git.is_dir() {
        return Some(git);
    }
    let link = fs::read_to_string(git).ok()?;
    let git_dir = root.join(link.strip_prefix("gitdir:")?.trim());
    Some(match fs::read_to_string(git_dir.join("commondir")) {
        Ok(common) => git_dir.join(common.trim()),
        Err(_) => git_dir,
    })
}
