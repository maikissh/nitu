use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use tauri::State;

use crate::git::changes::git_command;
use crate::system::failure::Failure;
use crate::git::github_cli::{Gh, GhFailure, GithubCli};
use crate::git::repository::repository_root;
use crate::language::type_errors::{in_background, in_own_group};

mod github;
mod boards;
mod issue;

pub(crate) use github::*;
pub(crate) use boards::*;
pub(crate) use issue::*;

const GIT: &str = "git";
const MAX_TITLE: usize = 256;
const STATUS_FIELD: &str = r#"field(name:"Status"){... on ProjectV2SingleSelectField{id options{id name}}}"#;
const ISSUE_FIELDS: &str =
    "id number title body url state closedAt labels(first:20){nodes{name}} assignees(first:20){nodes{login}}";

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
