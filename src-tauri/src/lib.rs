pub mod api;
pub mod commands;
pub mod config;
pub mod models;

use commands::{account_cmd, feed_cmd, settings_cmd, wallpaper_cmd};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            feed_cmd::get_home_feed,
            feed_cmd::search_youtube,
            feed_cmd::get_watch_video,
            settings_cmd::get_revanced_settings,
            settings_cmd::update_revanced_settings,
            wallpaper_cmd::save_wallpaper_base64,
            wallpaper_cmd::get_wallpaper_data_url,
            wallpaper_cmd::clear_wallpaper,
            account_cmd::get_account_profile,
            account_cmd::save_account_profile,
            account_cmd::logout_account,
            account_cmd::get_watch_history,
            account_cmd::add_watch_history,
            account_cmd::get_playlists,
            account_cmd::create_playlist,
        ])
        .run(tauri::generate_context!())
        .expect("error while running RustTube ReVanced application");
}
