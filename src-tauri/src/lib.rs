mod data_file;
mod drafts;
mod folders;
mod repository;
mod search;
#[cfg(test)]
mod temporary_dir;
mod text_file;

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            data_file::read_data_file,
            data_file::write_data_file,
            data_file::set_aside_data_file,
            data_file::has_set_aside_data,
            data_file::copy_data_file_aside,
            drafts::read_drafts,
            drafts::write_draft,
            drafts::delete_draft,
            folders::list_folder,
            folders::folder_exists,
            folders::is_git_repository,
            search::list_project_files,
            search::search_text,
            text_file::read_text_file,
            text_file::save_text_file,
            text_file::overwrite_text_file
        ])
        .run(tauri::generate_context!())
        .expect("no se ha podido arrancar Nitu");
}
