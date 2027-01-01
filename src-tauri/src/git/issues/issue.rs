use super::*;

#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Issue {
    pub(super) number: u64,
    pub(super) title: String,
    pub(super) body: String,
    pub(super) url: String,
    pub(super) closed: bool,
    pub(super) closed_at: Option<String>,
    pub(super) labels: Vec<String>,
    pub(super) assignees: Vec<String>,
    pub(super) status: Option<String>,
}

#[derive(Clone, Copy, Debug, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum IssueKind {
    Feature,
    Bug,
}

impl IssueKind {
    pub(super) fn label(self) -> (&'static str, &'static str) {
        match self {
            IssueKind::Feature => ("enhancement", "a2eeef"),
            IssueKind::Bug => ("bug", "d73a4a"),
        }
    }
}

#[derive(Debug, Deserialize)]
pub struct IssueDraft {
    pub(super) title: String,
    pub(super) body: String,
    pub(super) kind: IssueKind,
}

#[derive(Debug, Deserialize)]
pub struct Destination {
    pub(super) board: String,
    pub(super) field: String,
    pub(super) column: String,
}

#[derive(Debug, PartialEq, Serialize)]
pub struct Placement {
    pub(super) item: Option<String>,
    pub(super) failure: Option<Failure>,
}

#[derive(Debug, PartialEq, Serialize)]
pub struct Started {
    pub(super) issue: Issue,
    pub(super) warning: Option<Failure>,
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

pub(super) fn issue(content: &Value, status: &Value) -> Issue {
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

pub(super) struct Author {
    pub(super) repository_id: String,
    pub(super) id: String,
    pub(super) login: String,
    pub(super) label_id: Option<String>,
}

pub(super) fn author(gh: &Gh, repository: &Repository, label: &str) -> Result<Author, GhFailure> {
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

pub(super) fn labelled_author(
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

pub(super) fn same_text(first: &str, second: &str) -> bool {
    first.replace("\r\n", "\n").trim() == second.replace("\r\n", "\n").trim()
}

pub(super) fn find_open_issue(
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

pub(super) fn create_issue(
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

pub(super) fn place_issue(gh: &Gh, destination: &Destination, issue: &str, item: Option<String>) -> Placement {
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

pub(super) struct Current {
    pub(super) id: String,
    pub(super) issue: Issue,
    pub(super) item: Option<String>,
    pub(super) viewer: String,
}

pub(super) fn current_issue(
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

pub(super) fn start_issue(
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

pub(super) fn finish_issue(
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
