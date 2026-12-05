use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct ReVancedSettings {
    // Theme & Custom Wallpaper
    pub theme: String, // "system" | "light" | "dark" | "amoled"
    pub wallpaper_path: Option<String>,
    pub wallpaper_blur: u32,    // 0 - 20 px
    pub wallpaper_opacity: u32, // 0 - 85 %

    // AdBlock
    pub block_video_ads: bool,
    pub block_feed_ads: bool,
    pub block_premium_popups: bool,

    // SponsorBlock
    pub sponsorblock_enabled: bool,
    pub sb_skip_sponsor: bool,
    pub sb_skip_intro: bool,
    pub sb_skip_outro: bool,
    pub sb_skip_selfpromo: bool,

    // Return YouTube Dislike
    pub ryd_enabled: bool,

    // Player & Background Play
    pub background_play: bool,
    pub default_quality: String, // "auto" | "720p" | "1080p"
    pub default_speed: f64,      // 1.0 - 2.0

    // Layout Filters
    pub hide_shorts: bool,
    pub hide_create_button: bool,
    pub hide_cast_button: bool,
    pub hide_mixes: bool,
}

impl Default for ReVancedSettings {
    fn default() -> Self {
        Self {
            theme: "system".to_string(),
            wallpaper_path: None,
            wallpaper_blur: 8,
            wallpaper_opacity: 45,
            block_video_ads: true,
            block_feed_ads: true,
            block_premium_popups: true,
            sponsorblock_enabled: true,
            sb_skip_sponsor: true,
            sb_skip_intro: true,
            sb_skip_outro: true,
            sb_skip_selfpromo: true,
            ryd_enabled: true,
            background_play: true,
            default_quality: "auto".to_string(),
            default_speed: 1.0,
            hide_shorts: false,
            hide_create_button: false,
            hide_cast_button: false,
            hide_mixes: false,
        }
    }
}

impl ReVancedSettings {
    pub fn active_sponsorblock_categories(&self) -> Vec<&'static str> {
        if !self.sponsorblock_enabled {
            return Vec::new();
        }
        let mut cats = Vec::new();
        if self.sb_skip_sponsor {
            cats.push("sponsor");
        }
        if self.sb_skip_intro {
            cats.push("intro");
        }
        if self.sb_skip_outro {
            cats.push("outro");
        }
        if self.sb_skip_selfpromo {
            cats.push("selfpromo");
        }
        cats
    }
}

fn settings_file_path(app_data_dir: &Path) -> PathBuf {
    app_data_dir.join("revanced_settings.json")
}

pub fn load_settings(app_data_dir: &Path) -> ReVancedSettings {
    let path = settings_file_path(app_data_dir);
    if !path.exists() {
        return ReVancedSettings::default();
    }
    match fs::read_to_string(&path) {
        Ok(content) => serde_json::from_str(&content).unwrap_or_default(),
        Err(_) => ReVancedSettings::default(),
    }
}

pub fn save_settings(app_data_dir: &Path, settings: &ReVancedSettings) -> Result<(), String> {
    if !app_data_dir.exists() {
        fs::create_dir_all(app_data_dir)
            .map_err(|e| format!("Failed to create app data dir: {}", e))?;
    }
    let path = settings_file_path(app_data_dir);
    let json = serde_json::to_string_pretty(settings)
        .map_err(|e| format!("Failed to serialize settings: {}", e))?;
    fs::write(&path, json).map_err(|e| format!("Failed to write settings file: {}", e))
}
