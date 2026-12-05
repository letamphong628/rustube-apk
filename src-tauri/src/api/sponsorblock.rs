use crate::models::video::SponsorSegment;
use once_cell::sync::Lazy;
use reqwest::Client;
use serde::Deserialize;
use std::time::Duration;

static SB_CLIENT: Lazy<Client> = Lazy::new(|| {
    Client::builder()
        .timeout(Duration::from_secs(5))
        .user_agent("RustTube-ReVanced/1.0")
        .build()
        .expect("Failed to build SponsorBlock HTTP client")
});

#[derive(Debug, Deserialize)]
struct RawSponsorSegment {
    #[serde(rename = "UUID")]
    uuid: String,
    category: String,
    segment: [f64; 2],
    #[serde(rename = "actionType", default)]
    action_type: String,
}

pub async fn fetch_segments(video_id: &str, categories: &[&str]) -> Vec<SponsorSegment> {
    if categories.is_empty() || video_id.is_empty() {
        return Vec::new();
    }

    let cats_json = serde_json::to_string(categories).unwrap_or_else(|_| "[\"sponsor\"]".into());
    let encoded_cats = urlencoding::encode(&cats_json);
    let url = format!(
        "https://sponsor.ajay.app/api/skipSegments?videoID={}&categories={}",
        urlencoding::encode(video_id),
        encoded_cats
    );

    let resp = match SB_CLIENT.get(&url).send().await {
        Ok(r) if r.status().is_success() => r,
        _ => return Vec::new(),
    };

    let raw_list: Vec<RawSponsorSegment> = match resp.json().await {
        Ok(list) => list,
        Err(_) => return Vec::new(),
    };

    raw_list
        .into_iter()
        .map(|s| SponsorSegment {
            uuid: s.uuid,
            category: s.category,
            start_time: s.segment[0],
            end_time: s.segment[1],
            action_type: if s.action_type.is_empty() {
                "skip".to_string()
            } else {
                s.action_type
            },
        })
        .collect()
}
