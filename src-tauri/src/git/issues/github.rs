use super::*;

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Repository {
    pub(super) owner: String,
    pub(super) name: String,
}

impl Repository {
    pub(super) fn full_name(&self) -> String {
        format!("{}/{}", self.owner, self.name)
    }
}

#[derive(Debug, PartialEq, Serialize)]
#[serde(tag = "status", rename_all = "kebab-case")]
pub enum Answer<T> {
    Ready { repository: Repository, value: T },
    NoRepository,
    NoRemote,
    NoGh,
    NoSession,
    NoScope,
}

pub(super) fn with_access<T>(
    git: &str,
    project: &Path,
    find_gh: impl FnOnce() -> Option<Gh>,
    work: impl FnOnce(&Gh, &Repository) -> Result<T, GhFailure>,
) -> Result<Answer<T>, Failure> {
    if !project.is_dir() {
        return Err(Failure::FolderMissing);
    }
    if repository_root(project).is_none() {
        return Ok(Answer::NoRepository);
    }
    let Some(repository) = origin(git, project)? else {
        return Ok(Answer::NoRemote);
    };
    let Some(gh) = find_gh() else {
        return Ok(Answer::NoGh);
    };
    match gh.session().and_then(|()| work(&gh, &repository)) {
        Ok(value) => Ok(Answer::Ready { repository, value }),
        Err(GhFailure::NoSession) => Ok(Answer::NoSession),
        Err(GhFailure::NoScope) => Ok(Answer::NoScope),
        Err(GhFailure::NotFound(_)) => Err(no_access(&repository)),
        Err(GhFailure::Message(message)) => Err(message),
    }
}

pub(super) fn no_access(repository: &Repository) -> Failure {
    Failure::RepositoryNoAccess {
        repository: repository.full_name(),
    }
}

pub(super) fn origin(git: &str, project: &Path) -> Result<Option<Repository>, Failure> {
    let mut command = git_command(git);
    command
        .arg("-C")
        .arg(project)
        .args(["remote", "get-url", "origin"]);
    in_own_group(&mut command);
    let output = command
        .output()
        .map_err(|error| Failure::GitRunFailed {
            cause: Box::new(error.into()),
        })?;
    Ok(output
        .status
        .success()
        .then(|| parse_remote(&String::from_utf8_lossy(&output.stdout)))
        .flatten())
}

pub(super) fn parse_remote(address: &str) -> Option<Repository> {
    let address = address.trim();
    let (host, path) = match address.split_once("://") {
        Some((scheme, rest)) => {
            if !["https", "http", "ssh", "git"].contains(&scheme) {
                return None;
            }
            let (authority, path) = rest.split_once('/')?;
            let host = authority.rsplit_once('@').map_or(authority, |(_, host)| host);
            (host.split_once(':').map_or(host, |(host, _)| host), path)
        }
        None => {
            let (authority, path) = address.split_once(':')?;
            (
                authority.rsplit_once('@').map_or(authority, |(_, host)| host),
                path,
            )
        }
    };
    if !["github.com", "ssh.github.com", "www.github.com"]
        .iter()
        .any(|known| host.eq_ignore_ascii_case(known))
    {
        return None;
    }
    let path = path.trim_matches('/');
    let (owner, name) = path.strip_suffix(".git").unwrap_or(path).split_once('/')?;
    let valid = |part: &str| {
        !part.is_empty()
            && part
                .chars()
                .all(|char| char.is_ascii_alphanumeric() || "-_.".contains(char))
    };
    (valid(owner) && valid(name)).then(|| Repository {
        owner: owner.to_owned(),
        name: name.to_owned(),
    })
}

pub(super) fn text(value: &Value) -> String {
    value.as_str().unwrap_or_default().to_owned()
}

pub(super) fn nodes(value: &Value) -> impl Iterator<Item = &Value> {
    value["nodes"]
        .as_array()
        .into_iter()
        .flatten()
        .filter(|node| !node.is_null())
}

pub(super) fn next_page(connection: &Value, cursor: &mut Value) -> bool {
    let info = &connection["pageInfo"];
    if let Some(end) = info["endCursor"].as_str() {
        *cursor = json!(end);
    }
    info["hasNextPage"] == true
}

pub(super) fn reason(failure: GhFailure) -> Failure {
    match failure {
        GhFailure::Message(message) => message,
        GhFailure::NoSession => Failure::GithubNoSession,
        GhFailure::NoScope => Failure::GithubNoScope,
        GhFailure::NotFound(_) => Failure::BoardGone,
    }
}
