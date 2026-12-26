mod changes;
mod create;
mod data_file;
mod drafts;
mod file_actions;
mod folders;
mod preview;
mod repository;
mod search;
#[cfg(test)]
mod temporary_dir;
mod text_file;
mod window_size;

use tauri::Manager;

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(preview::PreviewFolders::default())
        .manage(window_size::LastWindowSize::default())
        .setup(|app| {
            if let Some(window) = app.get_webview_window("main") {
                window_size::restore(&window);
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
            changes::git_changes,
            create::create_entry,
            file_actions::rename_entry,
            file_actions::duplicate_entry,
            file_actions::trash_entry,
            file_actions::open_containing_folder,
            search::list_project_files,
            search::search_text,
            text_file::read_text_file,
            text_file::save_text_file,
            text_file::overwrite_text_file
        ])
        .run(tauri::generate_context!())
        .expect("no se ha podido arrancar Nitu");
}
