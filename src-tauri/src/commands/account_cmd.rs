use crate::models::video::{AccountProfile, HistoryItem, PlaylistItem};
use chrono::Utc;
use std::fs;
use std::path::PathBuf;
use tauri::{AppHandle, Manager};

fn data_file(app: &AppHandle, name: &str) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Cannot resolve app data dir: {}", e))?;
    if !dir.exists() {
        fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    }
    Ok(dir.join(name))
}

#[tauri::command]
pub fn get_account_profile(app: AppHandle) -> Result<AccountProfile, String> {
    let path = data_file(&app, "account_profile.json")?;
    if !path.exists() {
        return Ok(AccountProfile::default());
    }
    let content = fs::read_to_string(path).unwrap_or_default();
    Ok(serde_json::from_str(&content).unwrap_or_default())
}

#[tauri::command]
pub fn save_account_profile(
    app: AppHandle,
    profile: AccountProfile,
) -> Result<AccountProfile, String> {
    let path = data_file(&app, "account_profile.json")?;
    let json = serde_json::to_string_pretty(&profile).map_err(|e| e.to_string())?;
    fs::write(path, json).map_err(|e| e.to_string())?;
    Ok(profile)
}

#[tauri::command]
pub fn logout_account(app: AppHandle) -> Result<(), String> {
    let path = data_file(&app, "account_profile.json")?;
    if path.exists() {
        let _ = fs::remove_file(path);
    }
    Ok(())
}

#[tauri::command]
pub fn get_watch_history(app: AppHandle) -> Result<Vec<HistoryItem>, String> {
    let path = data_file(&app, "watch_history.json")?;
    if !path.exists() {
        return Ok(Vec::new());
    }
    let content = fs::read_to_string(path).unwrap_or_default();
    Ok(serde_json::from_str(&content).unwrap_or_default())
}

#[tauri::command]
pub fn add_watch_history(
    app: AppHandle,
    id: String,
    title: String,
    channel_name: String,
    thumbnail: String,
) -> Result<Vec<HistoryItem>, String> {
    let path = data_file(&app, "watch_history.json")?;
    let mut list: Vec<HistoryItem> = if path.exists() {
        serde_json::from_str(&fs::read_to_string(&path).unwrap_or_default()).unwrap_or_default()
    } else {
        Vec::new()
    };

    list.retain(|item| item.id != id);
    list.insert(
        0,
        HistoryItem {
            id,
            title,
            channel_name,
            thumbnail,
            watched_at: Utc::now().format("%d/%m/%Y %H:%M").to_string(),
        },
    );
    list.truncate(50);

    let json = serde_json::to_string_pretty(&list).map_err(|e| e.to_string())?;
    fs::write(path, json).map_err(|e| e.to_string())?;
    Ok(list)
}

#[tauri::command]
pub fn get_playlists(app: AppHandle) -> Result<Vec<PlaylistItem>, String> {
    let path = data_file(&app, "playlists.json")?;
    if !path.exists() {
        return Ok(vec![
            PlaylistItem {
                id: "watch_later".into(),
                name: "Xem sau".into(),
                videos: Vec::new(),
            },
            PlaylistItem {
                id: "liked".into(),
                name: "Video đã thích".into(),
                videos: Vec::new(),
            },
        ]);
    }
    let content = fs::read_to_string(path).unwrap_or_default();
    Ok(serde_json::from_str(&content).unwrap_or_default())
}

#[tauri::command]
pub fn create_playlist(app: AppHandle, name: String) -> Result<Vec<PlaylistItem>, String> {
    let mut lists = get_playlists(app.clone())?;
    let trimmed = name.trim();
    if !trimmed.is_empty() {
        lists.push(PlaylistItem {
            id: format!("pl_{}", Utc::now().timestamp()),
            name: trimmed.to_string(),
            videos: Vec::new(),
        });
        let path = data_file(&app, "playlists.json")?;
        let json = serde_json::to_string_pretty(&lists).map_err(|e| e.to_string())?;
        fs::write(path, json).map_err(|e| e.to_string())?;
    }
    Ok(lists)
}
