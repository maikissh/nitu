use super::*;

#[derive(Debug, PartialEq, Serialize)]
pub struct StatusOption {
    pub(super) id: String,
    pub(super) name: String,
}

#[derive(Debug, PartialEq, Serialize)]
pub struct StatusField {
    pub(super) id: String,
    pub(super) options: Vec<StatusOption>,
}

#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Board {
    pub(super) id: String,
    pub(super) number: u64,
    pub(super) title: String,
    pub(super) url: String,
    pub(super) linked: bool,
    pub(super) can_edit: bool,
    pub(super) field: Option<StatusField>,
}

#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CreatedBoard {
    pub(super) board: Board,
    pub(super) link_failure: Option<Failure>,
    pub(super) public: bool,
}

#[derive(Debug, PartialEq, Serialize)]
pub struct BoardIssues {
    pub(super) id: String,
    pub(super) number: u64,
    pub(super) title: String,
    pub(super) url: String,
    pub(super) field: Option<StatusField>,
    pub(super) issues: Vec<Issue>,
}

pub(super) fn status_field(board: &Value) -> Option<StatusField> {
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

pub(super) fn board(value: &Value, linked: bool) -> Board {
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

pub(super) fn require_issues(repository: &Repository, data: &Value) -> Result<(), GhFailure> {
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

pub(super) fn boards(gh: &Gh, repository: &Repository) -> Result<Vec<Board>, GhFailure> {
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

pub(super) fn board_issues(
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

pub(super) fn identifiers(gh: &Gh, repository: &Repository) -> Result<(String, String), GhFailure> {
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

pub(super) fn link_board(gh: &Gh, repository_id: &str, board: &str) -> Result<(), GhFailure> {
    gh.graphql(
        "mutation($board:ID!,$repository:ID!){linkProjectV2ToRepository(input:{projectId:$board,repositoryId:$repository}){repository{id}}}",
        json!({ "board": board, "repository": repository_id }),
    )
    .map(|_| ())
}

pub(super) fn create_board(gh: &Gh, repository: &Repository, title: &str) -> Result<CreatedBoard, GhFailure> {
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

pub(super) fn add_to_board(gh: &Gh, board: &str, issue: &str) -> Result<String, GhFailure> {
    let data = gh.graphql(
        "mutation($board:ID!,$content:ID!){addProjectV2ItemById(input:{projectId:$board,contentId:$content}){item{id}}}",
        json!({ "board": board, "content": issue }),
    )?;
    Ok(text(&data["addProjectV2ItemById"]["item"]["id"]))
}

pub(super) fn set_column(gh: &Gh, destination: &Destination, item: &str) -> Result<(), GhFailure> {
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

pub(super) fn move_issue(gh: &Gh, destination: &Destination, current: &Current) -> Result<(), GhFailure> {
    if current.issue.status.as_deref() == Some(destination.column.as_str()) {
        return Ok(());
    }
    let item = match &current.item {
        Some(item) => item.clone(),
        None => add_to_board(gh, &destination.board, &current.id)?,
    };
    set_column(gh, destination, &item)
}
