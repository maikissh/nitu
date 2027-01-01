use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use tauri::State;

use crate::git::changes::git_command;
use crate::system::failure::Failure;
use crate::git::github_cli::{Gh, GhFailure, GithubCli};
use crate::git::repository::repository_root;
use crate::language::type_errors::{in_background, in_own_group};

const GIT: &str = "git";
const MAX_TITLE: usize = 256;
const STATUS_FIELD: &str = r#"field(name:"Status"){... on ProjectV2SingleSelectField{id options{id name}}}"#;
const ISSUE_FIELDS: &str =
    "id number title body url state closedAt labels(first:20){nodes{name}} assignees(first:20){nodes{login}}";

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Repository {
    owner: String,
    name: String,
}

impl Repository {
    fn full_name(&self) -> String {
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

#[derive(Debug, PartialEq, Serialize)]
pub struct StatusOption {
    id: String,
    name: String,
}

#[derive(Debug, PartialEq, Serialize)]
pub struct StatusField {
    id: String,
    options: Vec<StatusOption>,
}

#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Board {
    id: String,
    number: u64,
    title: String,
    url: String,
    linked: bool,
    can_edit: bool,
    field: Option<StatusField>,
}

#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CreatedBoard {
    board: Board,
    link_failure: Option<Failure>,
    public: bool,
}

#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Issue {
    number: u64,
    title: String,
    body: String,
    url: String,
    closed: bool,
    closed_at: Option<String>,
    labels: Vec<String>,
    assignees: Vec<String>,
    status: Option<String>,
}

#[derive(Debug, PartialEq, Serialize)]
pub struct BoardIssues {
    id: String,
    number: u64,
    title: String,
    url: String,
    field: Option<StatusField>,
    issues: Vec<Issue>,
}

#[derive(Clone, Copy, Debug, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum IssueKind {
    Feature,
    Bug,
}

impl IssueKind {
    fn label(self) -> (&'static str, &'static str) {
        match self {
            IssueKind::Feature => ("enhancement", "a2eeef"),
            IssueKind::Bug => ("bug", "d73a4a"),
        }
    }
}

#[derive(Debug, Deserialize)]
pub struct IssueDraft {
    title: String,
    body: String,
    kind: IssueKind,
}

#[derive(Debug, Deserialize)]
pub struct Destination {
    board: String,
    field: String,
    column: String,
}

#[derive(Debug, PartialEq, Serialize)]
pub struct Placement {
    item: Option<String>,
    failure: Option<Failure>,
}

#[derive(Debug, PartialEq, Serialize)]
pub struct Started {
    issue: Issue,
    warning: Option<Failure>,
}

#[derive(Debug, PartialEq, Serialize)]
#[serde(tag = "result", rename_all = "kebab-case")]
pub enum Creation {
    Created {
        id: String,
        issue: Box<Issue>,
        placement: Placement,
    },
    Unknown {
        message: Failure,
    },
}

#[tauri::command]
pub async fn create_github_issue(
    cli: State<'_, GithubCli>,
    project: PathBuf,
    destination: Destination,
    draft: IssueDraft,
    check: bool,
) -> Result<Answer<Creation>, Failure> {
    let cli = cli.inner().clone();
    in_background(move || {
        with_access(
            GIT,
            &project,
            || cli.find(false),
            |gh, repository| create_issue(gh, repository, &destination, &draft, check),
        )
    })
    .await
}

#[tauri::command]
pub async fn place_github_issue(
    cli: State<'_, GithubCli>,
    project: PathBuf,
    destination: Destination,
    issue: String,
    item: Option<String>,
) -> Result<Answer<Placement>, Failure> {
    let cli = cli.inner().clone();
    in_background(move || {
        with_access(
            GIT,
            &project,
            || cli.find(false),
            |gh, _| Ok(place_issue(gh, &destination, &issue, item)),
        )
    })
    .await
}

#[tauri::command]
pub async fn start_github_issue(
    cli: State<'_, GithubCli>,
    project: PathBuf,
    destination: Destination,
    number: u64,
) -> Result<Answer<Started>, Failure> {
    let cli = cli.inner().clone();
    in_background(move || {
        with_access(
            GIT,
            &project,
            || cli.find(false),
            |gh, repository| start_issue(gh, repository, &destination, number),
        )
    })
    .await
}

#[tauri::command]
pub async fn finish_github_issue(
    cli: State<'_, GithubCli>,
    project: PathBuf,
    destination: Destination,
    number: u64,
) -> Result<Answer<()>, Failure> {
    let cli = cli.inner().clone();
    in_background(move || {
        with_access(
            GIT,
            &project,
            || cli.find(false),
            |gh, repository| finish_issue(gh, repository, &destination, number),
        )
    })
    .await
}

#[tauri::command]
pub async fn github_access(
    cli: State<'_, GithubCli>,
    project: PathBuf,
    search_again: bool,
) -> Result<Answer<()>, Failure> {
    let cli = cli.inner().clone();
    in_background(move || with_access(GIT, &project, || cli.find(search_again), |_, _| Ok(()))).await
}

#[tauri::command]
pub async fn github_boards(
    cli: State<'_, GithubCli>,
    project: PathBuf,
    search_again: bool,
) -> Result<Answer<Vec<Board>>, Failure> {
    let cli = cli.inner().clone();
    in_background(move || with_access(GIT, &project, || cli.find(search_again), boards)).await
}

#[tauri::command]
pub async fn github_board_issues(
    cli: State<'_, GithubCli>,
    project: PathBuf,
    board: String,
    search_again: bool,
) -> Result<Answer<Option<BoardIssues>>, Failure> {
    let cli = cli.inner().clone();
    in_background(move || {
        with_access(
            GIT,
            &project,
            || cli.find(search_again),
            |gh, repository| board_issues(gh, repository, &board),
        )
    })
    .await
}

#[tauri::command]
pub async fn create_github_board(
    cli: State<'_, GithubCli>,
    project: PathBuf,
    title: String,
) -> Result<Answer<CreatedBoard>, Failure> {
    let cli = cli.inner().clone();
    in_background(move || {
        with_access(
            GIT,
            &project,
            || cli.find(false),
            |gh, repository| create_board(gh, repository, &title),
        )
    })
    .await
}

#[tauri::command]
pub async fn link_github_board(
    cli: State<'_, GithubCli>,
    project: PathBuf,
    board: String,
) -> Result<Answer<()>, Failure> {
    let cli = cli.inner().clone();
    in_background(move || {
        with_access(
            GIT,
            &project,
            || cli.find(false),
            |gh, repository| {
                let (repository_id, _) = identifiers(gh, repository)?;
                link_board(gh, &repository_id, &board)
            },
        )
    })
    .await
}

fn with_access<T>(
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

fn no_access(repository: &Repository) -> Failure {
    Failure::RepositoryNoAccess {
        repository: repository.full_name(),
    }
}

fn origin(git: &str, project: &Path) -> Result<Option<Repository>, Failure> {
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

fn parse_remote(address: &str) -> Option<Repository> {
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

fn text(value: &Value) -> String {
    value.as_str().unwrap_or_default().to_owned()
}

fn nodes(value: &Value) -> impl Iterator<Item = &Value> {
    value["nodes"]
        .as_array()
        .into_iter()
        .flatten()
        .filter(|node| !node.is_null())
}

fn next_page(connection: &Value, cursor: &mut Value) -> bool {
    let info = &connection["pageInfo"];
    if let Some(end) = info["endCursor"].as_str() {
        *cursor = json!(end);
    }
    info["hasNextPage"] == true
}

fn status_field(board: &Value) -> Option<StatusField> {
    let field = &board["field"];
    Some(StatusField {
        id: field["id"].as_str()?.to_owned(),
        options: field["options"]
            .as_array()?
            .iter()
            .map(|option| StatusOption {
                id: text(&option["id"]),
                name: text(&option["name"]),
            })
            .collect(),
    })
}

fn board(value: &Value, linked: bool) -> Board {
    Board {
        id: text(&value["id"]),
        number: value["number"].as_u64().unwrap_or_default(),
        title: text(&value["title"]),
        url: text(&value["url"]),
        linked,
        can_edit: value["viewerCanUpdate"] == true,
        field: status_field(value),
    }
}

fn require_issues(repository: &Repository, data: &Value) -> Result<(), GhFailure> {
    if data["repository"].is_null() {
        return Err(GhFailure::Message(no_access(repository)));
    }
    if data["repository"]["hasIssuesEnabled"] == false {
        return Err(GhFailure::Message(Failure::IssuesDisabled {
            repository: repository.full_name(),
        }));
    }
    Ok(())
}

fn boards(gh: &Gh, repository: &Repository) -> Result<Vec<Board>, GhFailure> {
    let query = format!(
        "query($owner:String!,$name:String!,$after:String,$linkedAfter:String){{\
         repository(owner:$owner,name:$name){{hasIssuesEnabled \
         projectsV2(first:100,after:$linkedAfter){{pageInfo{{hasNextPage endCursor}} nodes{{id}}}} \
         owner{{... on ProjectV2Owner{{projectsV2(first:100,after:$after){{pageInfo{{hasNextPage endCursor}} \
         nodes{{id number title url closed viewerCanUpdate {STATUS_FIELD}}}}}}}}}}}}}"
    );
    let (mut after, mut linked_after) = (Value::Null, Value::Null);
    let mut linked: Vec<String> = Vec::new();
    let mut found: Vec<Value> = Vec::new();
    loop {
        let data = gh.graphql(
            &query,
            json!({
                "owner": repository.owner,
                "name": repository.name,
                "after": after,
                "linkedAfter": linked_after,
            }),
        )?;
        require_issues(repository, &data)?;
        let links = &data["repository"]["projectsV2"];
        let owned = &data["repository"]["owner"]["projectsV2"];
        linked.extend(nodes(links).map(|node| text(&node["id"])));
        for node in nodes(owned) {
            if node["closed"] != true && !found.iter().any(|seen| seen["id"] == node["id"]) {
                found.push(node.clone());
            }
        }
        let more_links = next_page(links, &mut linked_after);
        let more_boards = next_page(owned, &mut after);
        if !more_links && !more_boards {
            break;
        }
    }
    let mut boards: Vec<Board> = found
        .iter()
        .map(|value| board(value, linked.contains(&text(&value["id"]))))
        .collect();
    boards.sort_by_key(|board| !board.linked);
    Ok(boards)
}

fn issue(content: &Value, status: &Value) -> Issue {
    Issue {
        number: content["number"].as_u64().unwrap_or_default(),
        title: text(&content["title"]),
        body: text(&content["body"]),
        url: text(&content["url"]),
        closed: content["state"] == "CLOSED",
        closed_at: content["closedAt"].as_str().map(str::to_owned),
        labels: nodes(&content["labels"]).map(|label| text(&label["name"])).collect(),
        assignees: nodes(&content["assignees"])
            .map(|person| text(&person["login"]))
            .collect(),
        status: status["optionId"].as_str().map(str::to_owned),
    }
}

fn board_issues(
    gh: &Gh,
    repository: &Repository,
    board: &str,
) -> Result<Option<BoardIssues>, GhFailure> {
    let query = format!(
        "query($owner:String!,$name:String!,$board:ID!,$filter:String!,$after:String){{\
         repository(owner:$owner,name:$name){{hasIssuesEnabled}} \
         node(id:$board){{... on ProjectV2{{id number title url {STATUS_FIELD} \
         items(first:100,after:$after,query:$filter){{pageInfo{{hasNextPage endCursor}} nodes{{isArchived \
         fieldValueByName(name:\"Status\"){{... on ProjectV2ItemFieldSingleSelectValue{{optionId}}}} \
         content{{... on Issue{{__typename number title body url state closedAt repository{{nameWithOwner}} \
         labels(first:20){{nodes{{name}}}} assignees(first:20){{nodes{{login}}}}}}}}}}}}}}}}}}"
    );
    let full_name = repository.full_name();
    let mut after = Value::Null;
    let mut found: Option<BoardIssues> = None;
    loop {
        let answer = gh.graphql(
            &query,
            json!({
                "owner": repository.owner,
                "name": repository.name,
                "board": board,
                "filter": format!("repo:{full_name}"),
                "after": after,
            }),
        );
        let data = match answer {
            Err(GhFailure::NotFound(paths)) if paths.iter().all(|path| path == "node") => {
                return Ok(None);
            }
            answer => answer?,
        };
        require_issues(repository, &data)?;
        let node = &data["node"];
        if node["id"].is_null() {
            return Ok(None);
        }
        let result = found.get_or_insert_with(|| BoardIssues {
            id: text(&node["id"]),
            number: node["number"].as_u64().unwrap_or_default(),
            title: text(&node["title"]),
            url: text(&node["url"]),
            field: status_field(node),
            issues: Vec::new(),
        });
        result.issues.extend(
            nodes(&node["items"])
                .filter(|item| item["isArchived"] != true)
                .filter(|item| item["content"]["__typename"] == "Issue")
                .filter(|item| {
                    text(&item["content"]["repository"]["nameWithOwner"])
                        .eq_ignore_ascii_case(&full_name)
                })
                .map(|item| issue(&item["content"], &item["fieldValueByName"])),
        );
        if !next_page(&node["items"], &mut after) {
            return Ok(found);
        }
    }
}

fn identifiers(gh: &Gh, repository: &Repository) -> Result<(String, String), GhFailure> {
    let data = gh.graphql(
        "query($owner:String!,$name:String!){repository(owner:$owner,name:$name){id hasIssuesEnabled owner{id}}}",
        json!({ "owner": repository.owner, "name": repository.name }),
    )?;
    require_issues(repository, &data)?;
    Ok((
        text(&data["repository"]["id"]),
        text(&data["repository"]["owner"]["id"]),
    ))
}

fn link_board(gh: &Gh, repository_id: &str, board: &str) -> Result<(), GhFailure> {
    gh.graphql(
        "mutation($board:ID!,$repository:ID!){linkProjectV2ToRepository(input:{projectId:$board,repositoryId:$repository}){repository{id}}}",
        json!({ "board": board, "repository": repository_id }),
    )
    .map(|_| ())
}

fn create_board(gh: &Gh, repository: &Repository, title: &str) -> Result<CreatedBoard, GhFailure> {
    let title = title.trim();
    if title.is_empty() {
        return Err(GhFailure::Message(Failure::BoardNameMissing));
    }
    let (repository_id, owner_id) = identifiers(gh, repository)?;
    let data = gh.graphql(
        &format!(
            "mutation($owner:ID!,$title:String!){{createProjectV2(input:{{ownerId:$owner,title:$title}}){{\
             projectV2{{id number title url public viewerCanUpdate {STATUS_FIELD}}}}}}}"
        ),
        json!({ "owner": owner_id, "title": title }),
    )?;
    let created = &data["createProjectV2"]["projectV2"];
    let id = text(&created["id"]);
    let public = created["public"] == true
        && gh
            .graphql(
                "mutation($board:ID!){updateProjectV2(input:{projectId:$board,public:false}){projectV2{id}}}",
                json!({ "board": id }),
            )
            .is_err();
    let link_failure = link_board(gh, &repository_id, &id).err().map(|failure| match failure {
        GhFailure::Message(message) => message,
        _ => Failure::BoardLinkNotAllowed,
    });
    Ok(CreatedBoard {
        board: board(created, link_failure.is_none()),
        link_failure,
        public,
    })
}

struct Author {
    repository_id: String,
    id: String,
    login: String,
    label_id: Option<String>,
}

fn author(gh: &Gh, repository: &Repository, label: &str) -> Result<Author, GhFailure> {
    let data = gh.graphql(
        "query($owner:String!,$name:String!,$label:String!){viewer{id login} \
         repository(owner:$owner,name:$name){id hasIssuesEnabled labels(first:100,query:$label){nodes{id name}}}}",
        json!({ "owner": repository.owner, "name": repository.name, "label": label }),
    )?;
    require_issues(repository, &data)?;
    let found = nodes(&data["repository"]["labels"])
        .find(|node| text(&node["name"]).eq_ignore_ascii_case(label))
        .map(|node| text(&node["id"]));
    Ok(Author {
        repository_id: text(&data["repository"]["id"]),
        id: text(&data["viewer"]["id"]),
        login: text(&data["viewer"]["login"]),
        label_id: found,
    })
}

fn labelled_author(
    gh: &Gh,
    repository: &Repository,
    kind: IssueKind,
) -> Result<(Author, String), GhFailure> {
    let (label, color) = kind.label();
    let mut found = author(gh, repository, label)?;
    if found.label_id.is_none() {
        let created = gh.post(
            &format!("repos/{}/labels", repository.full_name()),
            json!({ "name": label, "color": color }),
        );
        found = author(gh, repository, label)?;
        if found.label_id.is_none() {
            created?;
        }
    }
    let Some(label_id) = found.label_id.clone() else {
        return Err(GhFailure::Message(Failure::LabelNotCreated {
            label: label.to_owned(),
        }));
    };
    Ok((found, label_id))
}

fn same_text(first: &str, second: &str) -> bool {
    first.replace("\r\n", "\n").trim() == second.replace("\r\n", "\n").trim()
}

fn find_open_issue(
    gh: &Gh,
    repository: &Repository,
    login: &str,
    draft: &IssueDraft,
) -> Result<Option<Value>, GhFailure> {
    let data = gh.graphql(
        &format!(
            "query($owner:String!,$name:String!,$label:String!,$login:String!){{\
             repository(owner:$owner,name:$name){{issues(first:50,states:OPEN,\
             orderBy:{{field:CREATED_AT,direction:DESC}},filterBy:{{labels:[$label],createdBy:$login}}){{\
             nodes{{{ISSUE_FIELDS}}}}}}}}}"
        ),
        json!({
            "owner": repository.owner,
            "name": repository.name,
            "label": draft.kind.label().0,
            "login": login,
        }),
    )?;
    Ok(nodes(&data["repository"]["issues"])
        .find(|node| {
            same_text(&text(&node["title"]), &draft.title)
                && same_text(&text(&node["body"]), &draft.body)
        })
        .cloned())
}

fn create_issue(
    gh: &Gh,
    repository: &Repository,
    destination: &Destination,
    draft: &IssueDraft,
    check: bool,
) -> Result<Creation, GhFailure> {
    let title = draft.title.trim();
    if title.is_empty() || title.chars().count() > MAX_TITLE {
        return Err(GhFailure::Message(Failure::IssueTitleLength { max: MAX_TITLE }));
    }
    let (author, label_id) = labelled_author(gh, repository, draft.kind)?;
    let existing = if check {
        find_open_issue(gh, repository, &author.login, draft)?
    } else {
        None
    };
    let content = match existing {
        Some(content) => content,
        None => {
            let answer = gh.graphql(
                &format!(
                    "mutation($repository:ID!,$title:String!,$body:String!,$assignee:ID!,$label:ID!){{\
                     createIssue(input:{{repositoryId:$repository,title:$title,body:$body,\
                     assigneeIds:[$assignee],labelIds:[$label]}}){{issue{{{ISSUE_FIELDS}}}}}}}"
                ),
                json!({
                    "repository": author.repository_id,
                    "title": title,
                    "body": draft.body,
                    "assignee": author.id,
                    "label": label_id,
                }),
            );
            match answer {
                Ok(mut data) => data["createIssue"]["issue"].take(),
                Err(failure) if failure.leaves_doubt() => {
                    match find_open_issue(gh, repository, &author.login, draft) {
                        Ok(Some(content)) => content,
                        _ => {
                            return Ok(Creation::Unknown {
                                message: reason(failure),
                            });
                        }
                    }
                }
                Err(failure) => return Err(failure),
            }
        }
    };
    let id = text(&content["id"]);
    let placement = place_issue(gh, destination, &id, None);
    Ok(Creation::Created {
        issue: Box::new(issue(&content, &json!({ "optionId": destination.column }))),
        id,
        placement,
    })
}

fn place_issue(gh: &Gh, destination: &Destination, issue: &str, item: Option<String>) -> Placement {
    let item = match item.map_or_else(|| add_to_board(gh, &destination.board, issue), Ok) {
        Ok(item) => item,
        Err(failure) => {
            return Placement {
                item: None,
                failure: Some(reason(failure)),
            };
        }
    };
    let failure = set_column(gh, destination, &item).err().map(reason);
    Placement {
        item: Some(item),
        failure,
    }
}

fn add_to_board(gh: &Gh, board: &str, issue: &str) -> Result<String, GhFailure> {
    let data = gh.graphql(
        "mutation($board:ID!,$content:ID!){addProjectV2ItemById(input:{projectId:$board,contentId:$content}){item{id}}}",
        json!({ "board": board, "content": issue }),
    )?;
    Ok(text(&data["addProjectV2ItemById"]["item"]["id"]))
}

fn set_column(gh: &Gh, destination: &Destination, item: &str) -> Result<(), GhFailure> {
    gh.graphql(
        "mutation($board:ID!,$item:ID!,$field:ID!,$option:String!){updateProjectV2ItemFieldValue(input:{\
         projectId:$board,itemId:$item,fieldId:$field,value:{singleSelectOptionId:$option}}){projectV2Item{id}}}",
        json!({
            "board": destination.board,
            "item": item,
            "field": destination.field,
            "option": destination.column,
        }),
    )
    .map(|_| ())
}

struct Current {
    id: String,
    issue: Issue,
    item: Option<String>,
    viewer: String,
}

fn current_issue(
    gh: &Gh,
    repository: &Repository,
    board: &str,
    number: u64,
) -> Result<Current, GhFailure> {
    let gone = || GhFailure::Message(Failure::IssueGone { number });
    let answer = gh.graphql(
        &format!(
            "query($owner:String!,$name:String!,$number:Int!){{viewer{{id}} \
             repository(owner:$owner,name:$name){{hasIssuesEnabled issue(number:$number){{{ISSUE_FIELDS} \
             projectItems(first:100){{nodes{{id project{{id}} \
             fieldValueByName(name:\"Status\"){{... on ProjectV2ItemFieldSingleSelectValue{{optionId}}}}}}}}}}}}}}"
        ),
        json!({ "owner": repository.owner, "name": repository.name, "number": number }),
    );
    let mut data = match answer {
        Err(GhFailure::NotFound(_)) => return Err(gone()),
        answer => answer?,
    };
    require_issues(repository, &data)?;
    let viewer = text(&data["viewer"]["id"]);
    let content = data["repository"]["issue"].take();
    if content.is_null() {
        return Err(gone());
    }
    let found = nodes(&content["projectItems"]).find(|item| item["project"]["id"] == board);
    Ok(Current {
        id: text(&content["id"]),
        item: found.map(|item| text(&item["id"])),
        issue: issue(
            &content,
            found.map_or(&Value::Null, |item| &item["fieldValueByName"]),
        ),
        viewer,
    })
}

fn move_issue(gh: &Gh, destination: &Destination, current: &Current) -> Result<(), GhFailure> {
    if current.issue.status.as_deref() == Some(destination.column.as_str()) {
        return Ok(());
    }
    let item = match &current.item {
        Some(item) => item.clone(),
        None => add_to_board(gh, &destination.board, &current.id)?,
    };
    set_column(gh, destination, &item)
}

fn start_issue(
    gh: &Gh,
    repository: &Repository,
    destination: &Destination,
    number: u64,
) -> Result<Started, GhFailure> {
    let current = current_issue(gh, repository, &destination.board, number)?;
    if current.issue.closed {
        return Err(GhFailure::Message(Failure::IssueClosed { number }));
    }
    move_issue(gh, destination, &current)?;
    let warning = if current.issue.assignees.is_empty() {
        gh.graphql(
            "mutation($issue:ID!,$assignee:ID!){addAssigneesToAssignable(input:{assignableId:$issue,assigneeIds:[$assignee]}){clientMutationId}}",
            json!({ "issue": current.id, "assignee": current.viewer }),
        )
        .err()
        .map(|failure| Failure::IssueNotAssigned {
            number,
            cause: Box::new(reason(failure)),
        })
    } else {
        None
    };
    Ok(Started {
        issue: Issue {
            status: Some(destination.column.clone()),
            ..current.issue
        },
        warning,
    })
}

fn finish_issue(
    gh: &Gh,
    repository: &Repository,
    destination: &Destination,
    number: u64,
) -> Result<(), GhFailure> {
    let current = current_issue(gh, repository, &destination.board, number)?;
    move_issue(gh, destination, &current)?;
    if current.issue.closed {
        return Ok(());
    }
    gh.graphql(
        "mutation($issue:ID!){closeIssue(input:{issueId:$issue}){issue{id}}}",
        json!({ "issue": current.id }),
    )
    .map(|_| ())
    .map_err(|failure| {
        GhFailure::Message(Failure::IssueNotClosed {
            number,
            cause: Box::new(reason(failure)),
        })
    })
}

fn reason(failure: GhFailure) -> Failure {
    match failure {
        GhFailure::Message(message) => message,
        GhFailure::NoSession => Failure::GithubNoSession,
        GhFailure::NoScope => Failure::GithubNoScope,
        GhFailure::NotFound(_) => Failure::BoardGone,
    }
}

#[cfg(test)]
mod tests {
    use std::fs;
    use std::time::Duration;

    use super::*;
    use crate::git::github_cli::tests::fake_gh;
    use crate::system::temporary_dir::TemporaryDir;

    const SESSION: &str = r#"if [ "$1" = auth ]; then echo '{"hosts":{"github.com":[{"active":true,"state":"success","scopes":"project"}]}}'; exit; fi"#;

    fn repository() -> Repository {
        Repository {
            owner: "me".to_owned(),
            name: "app".to_owned(),
        }
    }

    fn git_in(folder: &Path, args: &[&str]) {
        let status = crate::system::environment::command("git")
            .arg("-C")
            .arg(folder)
            .args(["-c", "user.name=a", "-c", "user.email=a@a"])
            .args(args)
            .output()
            .unwrap()
            .status;
        assert!(status.success(), "{args:?}");
    }

    fn answering(dir: &Path, cases: &[(&str, &str)]) -> Gh {
        let cases: String = cases
            .iter()
            .enumerate()
            .map(|(index, (mark, answer))| {
                fs::write(dir.join(format!("answer-{index}")), answer).unwrap();
                format!(
                    "  *'{mark}'*) cat '{}';;\n",
                    dir.join(format!("answer-{index}")).display()
                )
            })
            .collect();
        fake_gh(
            dir,
            &format!(
                "{SESSION}\nbody=$(cat)\nprintf '%s\\n' \"$body\" >> '{}'\ncase \"$body\" in\n{cases}  *) echo \"unexpected\" >&2; exit 1;;\nesac\n",
                dir.join("asked").display()
            ),
        )
    }

    fn item(number: u64, repository: &str, option: Option<&str>) -> Value {
        json!({
            "isArchived": false,
            "fieldValueByName": option.map(|id| json!({ "optionId": id })),
            "content": {
                "__typename": "Issue", "number": number, "title": format!("Issue {number}"),
                "body": "text", "url": "https://github.com/me/app/issues/1", "state": "OPEN",
                "closedAt": null, "repository": { "nameWithOwner": repository },
                "labels": { "nodes": [{ "name": "bug" }] },
                "assignees": { "nodes": [{ "login": "me" }] },
            }
        })
    }

    fn issues_page(cursor: Option<&str>, field: Value, items: Vec<Value>) -> String {
        json!({ "data": {
            "repository": { "hasIssuesEnabled": true },
            "node": {
                "id": "B", "number": 3, "title": "Board", "url": "u", "field": field,
                "items": {
                    "pageInfo": { "hasNextPage": cursor.is_some(), "endCursor": cursor },
                    "nodes": items,
                },
            },
        }})
        .to_string()
    }

    #[test]
    fn reads_the_owner_and_name_of_a_github_address() {
        for address in [
            "https://github.com/me/app",
            "https://github.com/me/app.git",
            "https://user@github.com/me/app.git/",
            "git@github.com:me/app.git",
            "git@github.com:me/app",
            "ssh://git@github.com/me/app.git",
            "ssh://git@ssh.github.com:443/me/app",
            "  https://GitHub.com/me/app\n",
        ] {
            assert_eq!(parse_remote(address), Some(repository()), "{address}");
        }
        for address in [
            "https://gitlab.com/me/app",
            "git@example.com:me/app.git",
            "https://github.com/me",
            "https://github.com/me/app/extra",
            "/home/me/app",
            "C:\\code\\app",
            "file:///github.com/me/app",
        ] {
            assert_eq!(parse_remote(address), None, "{address}");
        }
    }

    #[test]
    fn finds_origin_from_a_subfolder_and_from_a_worktree() {
        let dir = TemporaryDir::new();
        let main = dir.0.join("main");
        fs::create_dir_all(main.join("sub")).unwrap();
        git_in(&main, &["init", "-q"]);
        assert_eq!(origin("git", &main), Ok(None));
        git_in(&main, &["remote", "add", "origin", "git@github.com:me/app.git"]);
        git_in(&main, &["commit", "-q", "--allow-empty", "-m", "one"]);
        let tree = dir.0.join("tree");
        git_in(&main, &["worktree", "add", "-q", tree.to_str().unwrap()]);

        for folder in [&main, &main.join("sub"), &tree] {
            assert_eq!(origin("git", folder), Ok(Some(repository())));
        }
    }

    #[test]
    fn tells_each_state_before_asking_github() {
        let dir = TemporaryDir::new();
        let project = dir.0.join("app");
        fs::create_dir_all(&project).unwrap();
        let access = |gh: Option<Gh>| with_access("git", &project, || gh, |_, _| Ok(()));
        let answering = |script: &str| Some(fake_gh(&dir.0, script));

        let gone = dir.0.join("gone");
        assert_eq!(
            with_access("git", &gone, || None, |_, _| Ok(())),
            Err(Failure::FolderMissing)
        );
        assert_eq!(access(None), Ok(Answer::NoRepository));
        git_in(&project, &["init", "-q"]);
        assert_eq!(access(None), Ok(Answer::NoRemote));
        git_in(&project, &["remote", "add", "origin", "https://gitlab.com/me/app"]);
        assert_eq!(access(None), Ok(Answer::NoRemote));
        git_in(&project, &["remote", "set-url", "origin", "https://github.com/me/app"]);
        assert_eq!(access(None), Ok(Answer::NoGh));
        assert_eq!(access(answering("echo '{\"hosts\":{}}'\n")), Ok(Answer::NoSession));
        assert_eq!(
            access(answering(
                "echo '{\"hosts\":{\"github.com\":[{\"active\":true,\"state\":\"success\",\"scopes\":\"repo\"}]}}'\n"
            )),
            Ok(Answer::NoScope)
        );
        assert_eq!(
            access(answering(SESSION)),
            Ok(Answer::Ready { repository: repository(), value: () })
        );
    }

    #[test]
    fn joins_the_pages_of_boards_with_the_linked_ones_first() {
        let dir = TemporaryDir::new();
        let node = |id: &str, closed: bool| {
            json!({ "id": id, "number": 1, "title": id, "url": "u", "closed": closed,
                    "viewerCanUpdate": id != "B", "field": if id == "C" { json!({}) } else {
                        json!({ "id": "F", "options": [{ "id": "1", "name": "Todo" }] }) } })
        };
        let page = |cursor: Option<&str>, linked: &[&str], boards: Vec<Value>| {
            json!({ "data": { "repository": {
                "hasIssuesEnabled": true,
                "projectsV2": { "pageInfo": { "hasNextPage": false, "endCursor": null },
                                "nodes": linked.iter().map(|id| json!({ "id": id })).collect::<Vec<_>>() },
                "owner": { "projectsV2": { "pageInfo": { "hasNextPage": cursor.is_some(), "endCursor": cursor },
                                           "nodes": boards } },
            }}})
            .to_string()
        };
        let first = page(Some("two"), &["C"], vec![node("A", false), node("Z", true)]);
        let second = page(None, &[], vec![node("B", false), node("C", false)]);
        let gh = answering(&dir.0, &[(r#""after":"two""#, &second), (r#""after":null"#, &first)]);

        let found = boards(&gh, &repository()).unwrap();

        let summary: Vec<_> = found
            .iter()
            .map(|board| (board.id.as_str(), board.linked, board.can_edit, board.field.is_some()))
            .collect();
        assert_eq!(
            summary,
            [("C", true, true, false), ("A", false, true, true), ("B", false, false, true)]
        );
    }

    #[test]
    fn joins_the_pages_of_issues_of_the_repository_in_board_order() {
        let dir = TemporaryDir::new();
        let field = json!({ "id": "F", "options": [{ "id": "1", "name": "Todo" }] });
        let first = issues_page(
            Some("two"),
            field.clone(),
            vec![
                item(2, "Me/App", Some("1")),
                item(9, "me/other", Some("1")),
                json!({ "isArchived": false, "content": {} }),
                json!({ "isArchived": false, "content": null }),
            ],
        );
        let second = issues_page(None, field, vec![item(1, "me/app", None)]);
        let gh = answering(&dir.0, &[(r#""after":"two""#, &second), (r#""after":null"#, &first)]);

        let found = board_issues(&gh, &repository(), "B").unwrap().unwrap();

        assert_eq!(found.title, "Board");
        assert_eq!(found.field.unwrap().options[0].name, "Todo");
        let summary: Vec<_> = found
            .issues
            .iter()
            .map(|issue| (issue.number, issue.status.as_deref()))
            .collect();
        assert_eq!(summary, [(2, Some("1")), (1, None)]);
        assert_eq!(found.issues[0].labels, ["bug"]);
        assert_eq!(found.issues[0].assignees, ["me"]);
        let asked = fs::read_to_string(dir.0.join("asked")).unwrap();
        assert!(asked.contains(r#""filter":"repo:me/app""#));
    }

    #[test]
    fn reads_a_board_without_status_and_a_deleted_one() {
        let dir = TemporaryDir::new();
        let plain = issues_page(None, Value::Null, vec![]);
        let gh = answering(&dir.0, &[("repo:me/app", &plain)]);
        assert_eq!(board_issues(&gh, &repository(), "B").unwrap().unwrap().field, None);

        let gone = r#"{"data":{"repository":{"hasIssuesEnabled":true},"node":null},"errors":[{"type":"NOT_FOUND","path":["node"],"message":"no"}]}"#;
        let gh = answering(&dir.0, &[("repo:me/app", gone)]);
        assert_eq!(board_issues(&gh, &repository(), "B"), Ok(None));

        let disabled = r#"{"data":{"repository":{"hasIssuesEnabled":false},"node":null}}"#;
        let gh = answering(&dir.0, &[("repo:me/app", disabled)]);
        assert_eq!(
            board_issues(&gh, &repository(), "B"),
            Err(GhFailure::Message(Failure::IssuesDisabled {
                repository: "me/app".to_owned()
            }))
        );
    }

    #[test]
    fn creates_a_private_board_and_says_when_it_is_not_linked() {
        let dir = TemporaryDir::new();
        let ids = r#"{"data":{"repository":{"id":"R","hasIssuesEnabled":true,"owner":{"id":"O"}}}}"#;
        let created = r#"{"data":{"createProjectV2":{"projectV2":{"id":"B","number":7,"title":"app","url":"u","public":true,"viewerCanUpdate":true,"field":{"id":"F","options":[]}}}}}"#;
        let hidden = r#"{"data":{"updateProjectV2":{"projectV2":{"id":"B"}}}}"#;
        let linked = r#"{"data":{"linkProjectV2ToRepository":{"repository":{"id":"R"}}}}"#;
        let gh = answering(
            &dir.0,
            &[
                ("createProjectV2", created),
                ("public:false", hidden),
                ("linkProjectV2ToRepository", linked),
                ("repository(", ids),
            ],
        );
        let title = "$(rm -rf /) \"quoted\"";

        let result = create_board(&gh, &repository(), title).unwrap();

        assert!(!result.public && result.board.linked && result.link_failure.is_none());
        let asked = fs::read_to_string(dir.0.join("asked")).unwrap();
        assert!(asked.contains("public:false"));
        assert!(asked.contains(r#""title":"$(rm -rf /) \"quoted\"""#));

        let gh = answering(
            &dir.0,
            &[("createProjectV2", created), ("public:false", hidden), ("repository(", ids)],
        );
        let result = create_board(&gh, &repository(), "app").unwrap();
        assert!(!result.board.linked);
        assert_eq!(result.link_failure, Some(github_error("unexpected")));
    }

    const AUTHOR: &str = r#"{"data":{"viewer":{"id":"U","login":"me"},"repository":{"id":"R","hasIssuesEnabled":true,"labels":{"nodes":[{"id":"L","name":"Bug"},{"id":"E","name":"enhancement"}]}}}}"#;
    const NO_LABEL: &str = r#"{"data":{"viewer":{"id":"U","login":"me"},"repository":{"id":"R","hasIssuesEnabled":true,"labels":{"nodes":[{"id":"X","name":"bugfix"}]}}}}"#;
    const ADDED: &str = r#"{"data":{"addProjectV2ItemById":{"item":{"id":"IT"}}}}"#;
    const MOVED: &str = r#"{"data":{"updateProjectV2ItemFieldValue":{"projectV2Item":{"id":"IT"}}}}"#;
    const REFUSED: &str = r#"{"errors":[{"type":"FORBIDDEN","path":["x"],"message":"refused"}]}"#;

    fn destination() -> Destination {
        Destination {
            board: "B".to_owned(),
            field: "F".to_owned(),
            column: "1".to_owned(),
        }
    }

    fn draft(title: &str, body: &str) -> IssueDraft {
        IssueDraft {
            title: title.to_owned(),
            body: body.to_owned(),
            kind: IssueKind::Bug,
        }
    }

    fn content(title: &str, body: &str) -> Value {
        json!({ "id": "I", "number": 9, "title": title, "body": body, "url": "u", "state": "OPEN",
                "closedAt": null, "labels": { "nodes": [{ "name": "bug" }] },
                "assignees": { "nodes": [{ "login": "me" }] } })
    }

    fn created(title: &str, body: &str) -> String {
        json!({ "data": { "createIssue": { "issue": content(title, body) } } }).to_string()
    }

    fn open_issues(found: Vec<Value>) -> String {
        json!({ "data": { "repository": { "issues": { "nodes": found } } } }).to_string()
    }

    fn github_error(detail: &str) -> Failure {
        Failure::GithubError {
            detail: detail.to_owned(),
        }
    }

    fn placement(result: Result<Creation, GhFailure>) -> Placement {
        match result.unwrap() {
            Creation::Created { placement, .. } => placement,
            other => panic!("{other:?}"),
        }
    }

    fn times(dir: &Path, mark: &str) -> usize {
        fs::read_to_string(dir.join("asked")).unwrap().matches(mark).count()
    }

    #[test]
    fn creates_the_issue_with_its_text_and_puts_it_in_the_column() {
        let dir = TemporaryDir::new();
        let title = "-l \"quoted\" $(x) ñandú";
        let body = "- first\n- 'second'\n\ttildes: áéíóú";
        let made = created(title, body);
        let gh = answering(
            &dir.0,
            &[
                ("createIssue", &made),
                ("addProjectV2ItemById", ADDED),
                ("updateProjectV2ItemFieldValue", MOVED),
                ("viewer", AUTHOR),
            ],
        );

        let result = create_issue(&gh, &repository(), &destination(), &draft(title, body), false);

        let Ok(Creation::Created { id, issue, placement }) = result else {
            panic!("not created");
        };
        assert_eq!((id.as_str(), issue.number, issue.status.as_deref()), ("I", 9, Some("1")));
        assert_eq!(placement, Placement { item: Some("IT".to_owned()), failure: None });
        let asked = fs::read_to_string(dir.0.join("asked")).unwrap();
        let sent: Value = serde_json::from_str(
            asked.lines().find(|line| line.contains("createIssue")).unwrap(),
        )
        .unwrap();
        assert_eq!(sent["variables"]["title"], title);
        assert_eq!(sent["variables"]["body"], body);
        assert_eq!(sent["variables"]["label"], "L");
        assert_eq!(sent["variables"]["assignee"], "U");
    }

    #[test]
    fn creates_the_label_only_when_the_repository_does_not_have_it() {
        let dir = TemporaryDir::new();
        let posted = dir.0.join("posted");
        let made = created("t", "");
        for (name, answer) in [("none", NO_LABEL), ("all", AUTHOR), ("made", made.as_str()), ("added", ADDED), ("moved", MOVED)] {
            fs::write(dir.0.join(name), answer).unwrap();
        }
        let d = dir.0.display();
        let gh = fake_gh(
            &dir.0,
            &format!(
                "{SESSION}\nbody=$(cat)\nif [ \"$3\" = POST ]; then echo \"$6 $body\" >> '{d}/posted'; exit 0; fi\n\
                 case \"$body\" in\n  *createIssue*) cat '{d}/made';;\n  *addProjectV2ItemById*) cat '{d}/added';;\n  \
                 *updateProjectV2ItemFieldValue*) cat '{d}/moved';;\n  *) if [ -f '{d}/posted' ]; then cat '{d}/all'; else cat '{d}/none'; fi;;\nesac\n"
            ),
        );

        let first = create_issue(&gh, &repository(), &destination(), &draft("t", ""), false);
        assert_eq!(placement(first).failure, None);
        let second = create_issue(&gh, &repository(), &destination(), &draft("t", ""), false);
        assert_eq!(placement(second).failure, None);

        let posts = fs::read_to_string(posted).unwrap();
        assert_eq!(posts.lines().count(), 1);
        assert!(posts.starts_with("repos/me/app/labels "));
        assert!(posts.contains(r#""name":"bug""#));
    }

    #[test]
    fn does_not_create_the_issue_when_an_earlier_step_fails() {
        let dir = TemporaryDir::new();
        let refused = |gh: Gh| create_issue(&gh, &repository(), &destination(), &draft("t", ""), false);

        assert!(refused(answering(&dir.0, &[("viewer", REFUSED)])).is_err());
        assert!(refused(answering(&dir.0, &[("viewer", NO_LABEL)])).is_err());
        assert!(!fs::read_to_string(dir.0.join("asked")).unwrap().contains("createIssue"));
        assert!(refused(answering(&dir.0, &[("createIssue", REFUSED), ("viewer", AUTHOR)])).is_err());
        for title in ["  ", &"a".repeat(257)] {
            let gh = answering(&dir.0, &[]);
            assert!(create_issue(&gh, &repository(), &destination(), &draft(title, ""), false).is_err());
        }
    }

    #[test]
    fn says_what_is_left_and_repeats_only_that() {
        let dir = TemporaryDir::new();
        let made = created("t", "");
        let gh = answering(&dir.0, &[("createIssue", &made), ("addProjectV2ItemById", REFUSED), ("viewer", AUTHOR)]);
        let result = create_issue(&gh, &repository(), &destination(), &draft("t", ""), false);
        let left = placement(result);
        assert_eq!(left.item, None);
        assert_eq!(left.failure, Some(github_error("refused")));

        let gh = answering(
            &dir.0,
            &[("createIssue", &made), ("addProjectV2ItemById", ADDED), ("updateProjectV2ItemFieldValue", REFUSED), ("viewer", AUTHOR)],
        );
        let result = create_issue(&gh, &repository(), &destination(), &draft("t", ""), false);
        let left = placement(result);
        assert_eq!(left.item.as_deref(), Some("IT"));
        assert!(left.failure.is_some());

        fs::remove_file(dir.0.join("asked")).unwrap();
        let gh = answering(&dir.0, &[("updateProjectV2ItemFieldValue", MOVED)]);
        assert_eq!(place_issue(&gh, &destination(), "I", left.item).failure, None);
        assert_eq!(times(&dir.0, "addProjectV2ItemById"), 0);
        assert_eq!(times(&dir.0, "createIssue"), 0);

        let gh = answering(&dir.0, &[("addProjectV2ItemById", ADDED), ("updateProjectV2ItemFieldValue", MOVED)]);
        assert_eq!(place_issue(&gh, &destination(), "I", None).failure, None);
    }

    #[test]
    fn looks_for_the_issue_when_time_is_up_before_creating_another() {
        let dir = TemporaryDir::new();
        let d = dir.0.display().to_string();
        fs::write(dir.0.join("author"), AUTHOR).unwrap();
        fs::write(dir.0.join("added"), ADDED).unwrap();
        fs::write(dir.0.join("moved"), MOVED).unwrap();
        fs::write(dir.0.join("found"), open_issues(vec![])).unwrap();
        let mut gh = fake_gh(
            &dir.0,
            &format!(
                "{SESSION}\nbody=$(cat)\nprintf '%s\\n' \"$body\" >> '{d}/asked'\ncase \"$body\" in\n  *createIssue*) sleep 30;;\n  \
                 *issues\\(first*) cat '{d}/found';;\n  *addProjectV2ItemById*) cat '{d}/added';;\n  \
                 *updateProjectV2ItemFieldValue*) cat '{d}/moved';;\n  *) cat '{d}/author';;\nesac\n"
            ),
        );
        gh.timeout = Duration::from_secs(3);
        let title = "with \"quotes\"";
        let run = |check| create_issue(&gh, &repository(), &destination(), &draft(title, "a\nb"), check);

        assert!(matches!(run(false), Ok(Creation::Unknown { .. })));

        fs::write(
            dir.0.join("found"),
            open_issues(vec![content("other", "a\nb"), content(title, "a\r\nb")]),
        )
        .unwrap();
        fs::remove_file(dir.0.join("asked")).unwrap();
        assert_eq!(placement(run(true)).failure, None);
        assert_eq!(times(&dir.0, "createIssue"), 0);

        fs::remove_file(dir.0.join("asked")).unwrap();
        assert_eq!(placement(run(false)).failure, None);
        assert_eq!(times(&dir.0, "createIssue"), 1);
    }

    const CLOSED_NOW: &str = r#"{"data":{"closeIssue":{"issue":{"id":"I"}}}}"#;
    const ASSIGNED: &str = r#"{"data":{"addAssigneesToAssignable":{"clientMutationId":null}}}"#;

    fn current(state: &str, assignees: &[&str], column: Option<&str>) -> String {
        let mut found = content("t", "b");
        found["state"] = json!(state);
        found["assignees"] = json!({ "nodes": assignees.iter().map(|login| json!({ "login": login })).collect::<Vec<_>>() });
        found["projectItems"] = json!({ "nodes": column.map_or_else(Vec::new, |column| vec![
            json!({ "id": "OTHER", "project": { "id": "X" }, "fieldValueByName": { "optionId": "1" } }),
            json!({ "id": "IT", "project": { "id": "B" }, "fieldValueByName": { "optionId": column } }),
        ]) });
        json!({ "data": { "viewer": { "id": "U" }, "repository": { "hasIssuesEnabled": true, "issue": found } } })
            .to_string()
    }

    fn working(dir: &Path, found: &str, broken: &str) -> Gh {
        let _ = fs::remove_file(dir.join("asked"));
        let cases = [
            ("addAssigneesToAssignable", ASSIGNED),
            ("closeIssue", CLOSED_NOW),
            ("addProjectV2ItemById", ADDED),
            ("updateProjectV2ItemFieldValue", MOVED),
            ("issue(number", found),
        ]
        .map(|(mark, answer)| (mark, if mark == broken { REFUSED } else { answer }));
        answering(dir, &cases)
    }

    fn done_steps(dir: &Path) -> [usize; 4] {
        [
            "addProjectV2ItemById",
            "updateProjectV2ItemFieldValue",
            "addAssigneesToAssignable",
            "closeIssue",
        ]
        .map(|mark| times(dir, mark))
    }

    #[test]
    fn starts_an_issue_moving_it_and_assigning_it_only_without_anyone() {
        let dir = TemporaryDir::new();
        let start = |gh: Gh| start_issue(&gh, &repository(), &destination(), 9);

        let started = start(working(&dir.0, &current("OPEN", &[], Some("0")), "")).unwrap();
        assert_eq!(started.warning, None);
        assert_eq!((started.issue.number, started.issue.status.as_deref()), (9, Some("1")));
        assert_eq!(done_steps(&dir.0), [0, 1, 1, 0]);

        start(working(&dir.0, &current("OPEN", &["other"], Some("0")), "")).unwrap();
        assert_eq!(done_steps(&dir.0), [0, 1, 0, 0]);

        start(working(&dir.0, &current("OPEN", &["me"], Some("1")), "")).unwrap();
        assert_eq!(done_steps(&dir.0), [0, 0, 0, 0]);

        start(working(&dir.0, &current("OPEN", &["me"], None), "")).unwrap();
        assert_eq!(done_steps(&dir.0), [1, 1, 0, 0]);
    }

    #[test]
    fn does_not_start_a_closed_issue_or_one_that_cannot_be_moved() {
        let dir = TemporaryDir::new();
        let start = |gh: Gh| start_issue(&gh, &repository(), &destination(), 9);

        assert_eq!(
            start(working(&dir.0, &current("CLOSED", &[], Some("0")), "")),
            Err(GhFailure::Message(Failure::IssueClosed { number: 9 }))
        );
        assert_eq!(done_steps(&dir.0), [0, 0, 0, 0]);

        assert!(start(working(&dir.0, &current("OPEN", &[], Some("0")), "issue(number")).is_err());
        assert!(start(working(&dir.0, &current("OPEN", &[], None), "addProjectV2ItemById")).is_err());
        assert!(start(working(&dir.0, &current("OPEN", &[], Some("0")), "updateProjectV2ItemFieldValue")).is_err());
        assert_eq!(times(&dir.0, "addAssigneesToAssignable"), 0);

        let started = start(working(&dir.0, &current("OPEN", &[], Some("0")), "addAssigneesToAssignable")).unwrap();
        assert_eq!(
            started.warning,
            Some(Failure::IssueNotAssigned {
                number: 9,
                cause: Box::new(github_error("refused")),
            })
        );

        let gone = r#"{"data":{"repository":{"hasIssuesEnabled":true,"issue":null}},"errors":[{"type":"NOT_FOUND","path":["repository","issue"],"message":"no"}]}"#;
        assert_eq!(
            start(working(&dir.0, gone, "")),
            Err(GhFailure::Message(Failure::IssueGone { number: 9 }))
        );
    }

    #[test]
    fn finishes_an_issue_doing_only_what_is_left() {
        let dir = TemporaryDir::new();
        let finish = |gh: Gh| finish_issue(&gh, &repository(), &destination(), 9);

        finish(working(&dir.0, &current("OPEN", &[], Some("0")), "")).unwrap();
        assert_eq!(done_steps(&dir.0), [0, 1, 0, 1]);

        finish(working(&dir.0, &current("OPEN", &[], Some("1")), "")).unwrap();
        assert_eq!(done_steps(&dir.0), [0, 0, 0, 1]);

        finish(working(&dir.0, &current("CLOSED", &[], Some("0")), "")).unwrap();
        assert_eq!(done_steps(&dir.0), [0, 1, 0, 0]);

        finish(working(&dir.0, &current("CLOSED", &[], Some("1")), "")).unwrap();
        assert_eq!(done_steps(&dir.0), [0, 0, 0, 0]);

        for broken in ["issue(number", "addProjectV2ItemById", "updateProjectV2ItemFieldValue"] {
            let column = (broken != "addProjectV2ItemById").then_some("0");
            assert!(finish(working(&dir.0, &current("OPEN", &[], column), broken)).is_err(), "{broken}");
            assert_eq!(times(&dir.0, "closeIssue"), 0, "{broken}");
        }
        let failed = finish(working(&dir.0, &current("OPEN", &[], Some("0")), "closeIssue"));
        assert_eq!(
            failed,
            Err(GhFailure::Message(Failure::IssueNotClosed {
                number: 9,
                cause: Box::new(github_error("refused")),
            }))
        );
    }
}
