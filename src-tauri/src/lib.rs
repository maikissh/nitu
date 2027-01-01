pub mod agent_hooks;
pub mod agent_folder;
mod app_menu;
mod changes;
mod claude_usage;
mod clipboard;
mod closing;
pub mod codex_hooks;
mod create;
mod data_file;
mod drafts;
mod environment;
mod failure;
mod file_actions;
mod folder_use;
mod folders;
mod fonts;
mod github_cli;
pub mod hook_messenger;
mod issues;
mod java_server;
mod language_packages;
mod language_server;
pub mod launch_hooks;
mod preview;
mod programs;
mod pty;
mod repository;
mod search;
mod spelling;
#[cfg(test)]
mod temporary_dir;
mod terminals;
mod text_file;
mod window_front;
mod tray;
mod type_errors;
mod typed_claude;
mod update_download;
mod updates;
mod window_size;
mod worktree_include;
mod worktrees;
mod windows;
#[cfg(any(target_os = "macos", all(test, unix)))]
mod macos;

use tauri::webview::PageLoadEvent;
use tauri::{Manager, RunEvent, WebviewWindowBuilder};

pub fn run() {
    #[cfg(target_os = "linux")]
    environment::keep_appimage_descriptors();
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(window_front::bring_to_front))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(pty::Terminals::default())
        .manage(spelling::Dictionaries::default())
        .manage(agent_hooks::Hooks::default())
        .manage(type_errors::TypeChecks::default())
        .manage(github_cli::GithubCli::default())
        .manage(language_server::LanguageServers::default())
        .manage(language_packages::Installs::default())
        .manage(update_download::Downloads::<tauri_plugin_updater::Update>::default())
        .manage(updates::Restart::default())
        .on_page_load(|webview, payload| {
            if payload.event() == PageLoadEvent::Started {
                webview.state::<pty::Terminals>().close_all_in_background();
                webview.state::<type_errors::TypeChecks>().stop();
                webview.state::<language_server::LanguageServers>().stop_all();
                webview.state::<language_packages::Installs>().cancel_all();
            }
        })
        .manage(preview::PreviewFolders::default())
        .manage(window_size::LastWindowSize::default())
        .setup(|app| {
            if let Ok(data) = app.path().app_data_dir() {
                agent_hooks::remove_leftovers(&data);
                language_packages::remove_leftovers(&data);
            }
            // En Wayland la barra del sistema solo se quita si la ventana nace sin ella.
            let own_title_bar = cfg!(target_os = "linux")
                && app
                    .path()
                    .app_data_dir()
                    .is_ok_and(|data| data_file::chose_own_title_bar(&data));
            let config = app.config().app.windows[0].clone();
            let window = WebviewWindowBuilder::from_config(app, &config)?
                .decorations(config.decorations && !own_title_bar)
                .build()?;
            window.set_title(&app.package_info().name)?;
            if cfg!(windows) {
                window.set_decorations(false)?;
            }
            window_size::restore(&window);
            if cfg!(target_os = "macos") {
                app_menu::create(app)?;
            }
            if let Err(error) = tray::create(app) {
                eprintln!("Could not add the tray icon: {error}");
            }
            Ok(())
        })
        .on_window_event(window_size::follow)
        .register_uri_scheme_protocol("preview", |context, request| {
            preview::respond(&context.app_handle().state(), &request)
        })
        .invoke_handler(tauri::generate_handler![
            data_file::read_data_file,
            data_file::write_data_file,
            data_file::set_aside_data_file,
            data_file::has_set_aside_data,
            data_file::copy_data_file_aside,
            drafts::read_drafts,
            drafts::write_draft,
            drafts::delete_draft,
            preview::allow_preview,
            folders::list_folder,
            folders::folder_exists,
            folders::is_git_repository,
            folders::git_branch,
            fonts::list_monospace_fonts,
            changes::git_changes,
            changes::git_change_list,
            changes::git_file_diff,
            changes::git_init,
            worktrees::git_worktrees,
            worktrees::git_branches,
            worktrees::git_add_worktree,
            worktrees::git_remove_worktree,
            worktrees::git_worktree_has_submodules,
            create::create_entry,
            file_actions::rename_entry,
            file_actions::move_entry,
            file_actions::duplicate_entry,
            file_actions::trash_entry,
            file_actions::open_containing_folder,
            file_actions::open_link,
            search::list_project_files,
            search::search_text,
            text_file::stat_files,
            text_file::read_text_file,
            text_file::save_text_file,
            text_file::overwrite_text_file,
            terminals::open_terminal,
            terminals::write_terminal,
            terminals::resize_terminal,
            terminals::acknowledge_terminal,
            terminals::read_terminal_state,
            terminals::windows_build,
            terminals::close_terminal,
            folder_use::terminals_in_folder,
            folder_use::close_folder_processes,
            terminals::shell_name,
            terminals::open_agent_terminal,
            terminals::find_programs,
            terminals::remove_agent_setup,
            claude_usage::read_claude_usage,
            clipboard::read_clipboard,
            spelling::check_spelling,
            spelling::suggest_spelling,
            type_errors::find_type_configs,
            type_errors::check_type_config,
            type_errors::check_web_files,
            type_errors::cancel_type_check,
            language_server::find_language_server,
            language_server::start_language_server,
            language_server::send_language_server,
            language_server::stop_language_server,
            java_server::sync_java_mirror,
            java_server::java_load_problem,
            java_server::remove_java_data,
            language_packages::language_packages,
            language_packages::install_language,
            language_packages::cancel_language_install,
            language_packages::remove_language,
            app_menu::set_app_menu,
            tray::has_tray,
            tray::set_tray_icon,
            tray::set_tray_menu,
            issues::github_access,
            issues::github_boards,
            issues::github_board_issues,
            issues::create_github_board,
            issues::link_github_board,
            issues::create_github_issue,
            issues::place_github_issue,
            issues::start_github_issue,
            issues::finish_github_issue,
            updates::check_for_update,
            updates::download_update,
            updates::read_update_download,
            updates::install_update,
            updates::restart_app
        ])
        .build(tauri::generate_context!())
        .expect("could not start Nitu")
        .run(|app, event| {
            #[cfg(target_os = "macos")]
            if let RunEvent::Reopen { .. } = event {
                tray::show_window(app);
            }
            if let RunEvent::Exit = event {
                closing::close_everything(app);
                updates::install_on_quit(app);
                updates::restart_if_asked(app);
            }
        });
}
