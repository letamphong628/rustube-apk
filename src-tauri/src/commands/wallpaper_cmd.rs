use crate::config::revanced_settings::{load_settings, save_settings};
use base64::{engine::general_purpose, Engine as _};
use std::fs;
use std::path::PathBuf;
use tauri::{AppHandle, Manager};

fn mime_from_ext(ext: &str) -> &'static str {
    match ext.to_lowercase().as_str() {
        "png" => "image/png",
        "webp" => "image/webp",
        "gif" => "image/gif",
        _ => "image/jpeg",
    }
}

#[tauri::command]
pub fn save_wallpaper_base64(
    app: AppHandle,
    base64_data: String,
    extension: String,
) -> Result<String, String> {
    let data_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Cannot resolve app data dir: {}", e))?;

    if !data_dir.exists() {
        fs::create_dir_all(&data_dir)
            .map_err(|e| format!("Failed to create app data dir: {}", e))?;
    }

    let clean_ext = match extension.to_lowercase().as_str() {
        "png" | "webp" | "gif" | "jpg" | "jpeg" => extension.to_lowercase(),
        _ => "jpg".to_string(),
    };

    // Tách phần header "data:image/...;base64," nếu có
    let raw_b64 = match base64_data.split_once(',') {
        Some((_, rhs)) => rhs,
        None => base64_data.as_str(),
    };

    let bytes = general_purpose::STANDARD
        .decode(raw_b64.trim())
        .map_err(|e| format!("Invalid base64 image data: {}", e))?;

    let file_path = data_dir.join(format!("custom_wallpaper.{}", clean_ext));
    fs::write(&file_path, &bytes)
        .map_err(|e| format!("Failed to write wallpaper file: {}", e))?;

    let mut settings = load_settings(&data_dir);
    settings.wallpaper_path = Some(file_path.to_string_lossy().to_string());
    save_settings(&data_dir, &settings)?;

    let mime = mime_from_ext(&clean_ext);
    Ok(format!("data:{};base64,{}", mime, raw_b64.trim()))
}

#[tauri::command]
pub fn get_wallpaper_data_url(app: AppHandle) -> Result<Option<String>, String> {
    let data_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Cannot resolve app data dir: {}", e))?;
    let settings = load_settings(&data_dir);

    let Some(path_str) = settings.wallpaper_path else {
        return Ok(None);
    };

    let path = PathBuf::from(&path_str);
    if !path.exists() {
        return Ok(None);
    }

    let bytes = fs::read(&path)
        .map_err(|e| format!("Failed to read saved wallpaper: {}", e))?;
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("jpg");
    let mime = mime_from_ext(ext);
    let encoded = general_purpose::STANDARD.encode(bytes);

    Ok(Some(format!("data:{};base64,{}", mime, encoded)))
}

#[tauri::command]
pub fn clear_wallpaper(app: AppHandle) -> Result<(), String> {
    let data_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Cannot resolve app data dir: {}", e))?;
    let mut settings = load_settings(&data_dir);

    if let Some(path_str) = settings.wallpaper_path.take() {
        let path = PathBuf::from(path_str);
        if path.exists() {
            let _ = fs::remove_file(path);
        }
    }

    save_settings(&data_dir, &settings)
}
