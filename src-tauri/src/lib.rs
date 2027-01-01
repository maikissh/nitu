pub mod agents;
mod files;
mod git;
mod language;
mod storage;
mod system;
mod terminals;
mod updates;
mod window;
mod windows;
#[cfg(any(target_os = "macos", all(test, unix)))]
mod macos;

use tauri::webview::PageLoadEvent;
use tauri::{Manager, RunEvent, WebviewWindowBuilder};

pub fn run() {
    #[cfg(target_os = "linux")]
    system::environment::keep_appimage_descriptors();
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(window::window_front::bring_to_front))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(terminals::pty::Terminals::default())
        .manage(language::spelling::Dictionaries::default())
        .manage(agents::agent_hooks::Hooks::default())
        .manage(language::type_errors::TypeChecks::default())
        .manage(git::github_cli::GithubCli::default())
        .manage(language::language_server::LanguageServers::default())
        .manage(language::language_packages::Installs::default())
        .manage(updates::download::Downloads::<tauri_plugin_updater::Update>::default())
        .manage(updates::commands::Restart::default())
        .on_page_load(|webview, payload| {
            if payload.event() == PageLoadEvent::Started {
                webview.state::<terminals::pty::Terminals>().close_all_in_background();
                webview.state::<language::type_errors::TypeChecks>().stop();
                webview.state::<language::language_server::LanguageServers>().stop_all();
                webview.state::<language::language_packages::Installs>().cancel_all();
            }
        })
        .manage(files::preview::PreviewFolders::default())
        .manage(window::window_size::LastWindowSize::default())
        .setup(|app| {
            if let Ok(data) = app.path().app_data_dir() {
                agents::agent_hooks::remove_leftovers(&data);
                language::language_packages::remove_leftovers(&data);
            }
            // En Wayland la barra del sistema solo se quita si la ventana nace sin ella.
            let own_title_bar = cfg!(target_os = "linux")
                && app
                    .path()
                    .app_data_dir()
                    .is_ok_and(|data| storage::data_file::chose_own_title_bar(&data));
            let config = app.config().app.windows[0].clone();
            let window = WebviewWindowBuilder::from_config(app, &config)?
                .decorations(config.decorations && !own_title_bar)
                .build()?;
            window.set_title(&app.package_info().name)?;
            if cfg!(windows) {
                window.set_decorations(false)?;
            }
            window::window_size::restore(&window);
            if cfg!(target_os = "macos") {
                window::app_menu::create(app)?;
            }
            if let Err(error) = window::tray::create(app) {
                eprintln!("Could not add the tray icon: {error}");
            }
            Ok(())
        })
        .on_window_event(window::window_size::follow)
        .register_uri_scheme_protocol("preview", |context, request| {
            files::preview::respond(&context.app_handle().state(), &request)
        })
        .invoke_handler(tauri::generate_handler![
            storage::data_file::read_data_file,
            storage::data_file::write_data_file,
            storage::data_file::set_aside_data_file,
            storage::data_file::has_set_aside_data,
            storage::data_file::copy_data_file_aside,
            storage::drafts::read_drafts,
            storage::drafts::write_draft,
            storage::drafts::delete_draft,
            files::preview::allow_preview,
            files::folders::list_folder,
            files::folders::folder_exists,
            files::folders::is_git_repository,
            files::folders::git_branch,
            window::fonts::list_monospace_fonts,
            git::changes::git_changes,
            git::changes::git_change_list,
            git::changes::git_file_diff,
            git::changes::git_init,
            git::worktrees::git_worktrees,
            git::worktrees::git_branches,
            git::worktrees::git_add_worktree,
            git::worktrees::git_remove_worktree,
            git::worktrees::git_worktree_has_submodules,
            files::create::create_entry,
            files::file_actions::rename_entry,
            files::file_actions::move_entry,
            files::file_actions::duplicate_entry,
            files::file_actions::trash_entry,
            files::file_actions::open_containing_folder,
            files::file_actions::open_link,
            files::search::list_project_files,
            files::search::search_text,
            files::text_file::stat_files,
            files::text_file::read_text_file,
            files::text_file::save_text_file,
            files::text_file::overwrite_text_file,
            terminals::commands::open_terminal,
            terminals::commands::write_terminal,
            terminals::commands::resize_terminal,
            terminals::commands::acknowledge_terminal,
            terminals::commands::read_terminal_state,
            terminals::commands::windows_build,
            terminals::commands::close_terminal,
            terminals::folder_use::terminals_in_folder,
            terminals::folder_use::close_folder_processes,
            terminals::commands::shell_name,
            terminals::commands::open_agent_terminal,
            terminals::commands::find_programs,
            terminals::commands::remove_agent_setup,
            agents::claude_usage::read_claude_usage,
            system::clipboard::read_clipboard,
            language::spelling::check_spelling,
            language::spelling::suggest_spelling,
            language::type_errors::find_type_configs,
            language::type_errors::check_type_config,
            language::type_errors::check_web_files,
            language::type_errors::cancel_type_check,
            language::language_server::find_language_server,
            language::language_server::start_language_server,
            language::language_server::send_language_server,
            language::language_server::stop_language_server,
            language::java_server::sync_java_mirror,
            language::java_server::java_load_problem,
            language::java_server::remove_java_data,
            language::language_packages::language_packages,
            language::language_packages::install_language,
            language::language_packages::cancel_language_install,
            language::language_packages::remove_language,
            window::app_menu::set_app_menu,
            window::tray::has_tray,
            window::tray::set_tray_icon,
            window::tray::set_tray_menu,
            git::issues::github_access,
            git::issues::github_boards,
            git::issues::github_board_issues,
            git::issues::create_github_board,
            git::issues::link_github_board,
            git::issues::create_github_issue,
            git::issues::place_github_issue,
            git::issues::start_github_issue,
            git::issues::finish_github_issue,
            updates::commands::check_for_update,
            updates::commands::download_update,
            updates::commands::read_update_download,
            updates::commands::install_update,
            updates::commands::restart_app
        ])
        .build(tauri::generate_context!())
        .expect("could not start Nitu")
        .run(|app, event| {
            #[cfg(target_os = "macos")]
            if let RunEvent::Reopen { .. } = event {
                window::tray::show_window(app);
            }
            if let RunEvent::Exit = event {
                window::closing::close_everything(app);
                updates::commands::install_on_quit(app);
                updates::commands::restart_if_asked(app);
            }
        });
}
