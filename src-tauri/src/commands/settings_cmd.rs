use crate::config::revanced_settings::{load_settings, save_settings, ReVancedSettings};
use tauri::{AppHandle, Manager};

#[tauri::command]
pub fn get_revanced_settings(app: AppHandle) -> Result<ReVancedSettings, String> {
    let data_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Cannot resolve app data dir: {}", e))?;
    Ok(load_settings(&data_dir))
}

#[tauri::command]
pub fn update_revanced_settings(
    app: AppHandle,
    settings: ReVancedSettings,
) -> Result<ReVancedSettings, String> {
    let data_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Cannot resolve app data dir: {}", e))?;
    save_settings(&data_dir, &settings)?;
    Ok(settings)
}
