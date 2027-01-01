use std::fs;
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

use serde::Serialize;
use serde_json::{Value, json};
use tauri::{AppHandle, Manager};

const FILE: &str = "usage.json";

#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Usage {
    five_hour: Option<Window>,
    seven_day: Option<Window>,
    at: u64,
}

#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Window {
    used: f64,
    resets_at: u64,
}

#[tauri::command(async)]
pub fn read_claude_usage(app: AppHandle) -> Option<Usage> {
    let data = app.path().app_data_dir().ok()?;
    let path = file(&data.join(crate::agents::agent_hooks::FOLDER));
    let text = fs::read_to_string(&path).ok()?;
    let at = fs::metadata(&path).ok()?.modified().ok()?;
    let at = at.duration_since(UNIX_EPOCH).ok()?.as_millis();
    parse(&text, u64::try_from(at).ok()?)
}

pub fn file(folder: &Path) -> PathBuf {
    folder.join(FILE)
}

pub fn status_line(file: &Path, own: Option<Value>) -> Value {
    let file = file.display().to_string().replace('\'', r"'\''");
    let mut line = own.unwrap_or_else(|| json!({ "type": "command" }));
    let command = match line["command"].as_str() {
        Some(command) => format!("tee '{file}' | (\n{command}\n)"),
        None => format!("cat > '{file}'"),
    };
    line["command"] = command.into();
    line
}

pub fn own_status_line(home: &Path, project: &Path) -> Option<Value> {
    [
        project.join(".claude/settings.local.json"),
        project.join(".claude/settings.json"),
        home.join(".claude/settings.json"),
    ]
    .iter()
    .filter_map(|path| fs::read_to_string(path).ok())
    .filter_map(|text| serde_json::from_str::<Value>(&text).ok())
    .map(|settings| settings["statusLine"].clone())
    .find(|line| line["command"].is_string())
}

fn parse(text: &str, at: u64) -> Option<Usage> {
    let input: Value = serde_json::from_str(text).ok()?;
    let window = |name: &str| {
        let window = &input["rate_limits"][name];
        Some(Window {
            used: window["used_percentage"].as_f64()?,
            resets_at: window["resets_at"].as_u64()?,
        })
    };
    let five_hour = window("five_hour");
    let seven_day = window("seven_day");
    (five_hour.is_some() || seven_day.is_some()).then_some(Usage {
        five_hour,
        seven_day,
        at,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_the_limits_that_claude_reports() {
        let text = r#"{"rate_limits":{"five_hour":{"used_percentage":23,"resets_at":100}}}"#;
        let usage = parse(text, 5).unwrap();

        assert_eq!(usage.five_hour, Some(Window { used: 23.0, resets_at: 100 }));
        assert_eq!(usage.seven_day, None);
        assert_eq!(parse(r#"{"model":{}}"#, 5), None);
        assert_eq!(parse("{", 5), None);
    }

    #[test]
    fn keeps_the_status_line_of_the_person() {
        let own = json!({ "type": "command", "command": "hud", "padding": 1 });
        let line = status_line(Path::new("/a'b/usage.json"), Some(own));

        assert_eq!(line["command"], "tee '/a'\\''b/usage.json' | (\nhud\n)");
        assert_eq!(line["padding"], 1);
        assert_eq!(status_line(Path::new("/u"), None)["command"], "cat > '/u'");
    }
}
