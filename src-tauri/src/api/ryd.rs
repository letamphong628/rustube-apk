use crate::models::video::DislikeData;
use once_cell::sync::Lazy;
use reqwest::Client;
use serde::Deserialize;
use std::time::Duration;

static RYD_CLIENT: Lazy<Client> = Lazy::new(|| {
    Client::builder()
        .timeout(Duration::from_secs(5))
        .user_agent("RustTube-ReVanced/1.0")
        .build()
        .expect("Failed to build RYD HTTP client")
});

#[derive(Debug, Deserialize)]
struct RawRydResponse {
    #[serde(default)]
    likes: u64,
    #[serde(default)]
    dislikes: u64,
    #[serde(default)]
    rating: f64,
    #[serde(rename = "viewCount", default)]
    view_count: u64,
}

pub async fn fetch_dislikes(video_id: &str) -> Option<DislikeData> {
    if video_id.is_empty() {
        return None;
    }

    let url = format!(
        "https://returnyoutubedislikeapi.com/votes?videoId={}",
        urlencoding::encode(video_id)
    );

    let resp = RYD_CLIENT.get(&url).send().await.ok()?;
    if !resp.status().is_success() {
        return None;
    }

    let raw: RawRydResponse = resp.json().await.ok()?;
    Some(DislikeData {
        likes: raw.likes,
        dislikes: raw.dislikes,
        rating: raw.rating,
        view_count: raw.view_count,
    })
}
