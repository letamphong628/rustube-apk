use crate::api::innertube;
use crate::config::revanced_settings::load_settings;
use crate::models::video::{VideoItem, WatchData};
use tauri::{AppHandle, Manager};

#[tauri::command]
pub async fn get_home_feed(
    app: AppHandle,
    category: Option<String>,
) -> Result<Vec<VideoItem>, String> {
    let data_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Cannot resolve app data dir: {}", e))?;
    let settings = load_settings(&data_dir);
    innertube::fetch_home_feed(category, &settings).await
}

#[tauri::command]
pub async fn search_youtube(
    app: AppHandle,
    query: String,
) -> Result<Vec<VideoItem>, String> {
    let trimmed = query.trim();
    if trimmed.is_empty() {
        return Ok(Vec::new());
    }
    let data_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Cannot resolve app data dir: {}", e))?;
    let settings = load_settings(&data_dir);
    innertube::search_videos(trimmed, &settings).await
}

#[tauri::command]
pub async fn get_watch_video(
    app: AppHandle,
    video_id: String,
) -> Result<WatchData, String> {
    let data_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Cannot resolve app data dir: {}", e))?;
    let settings = load_settings(&data_dir);
    innertube::fetch_watch_data(&video_id, &settings).await
}
