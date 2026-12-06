use crate::api::{adblock, ryd, sponsorblock};
use crate::config::revanced_settings::ReVancedSettings;
use crate::models::video::{ChannelInfo, CommentItem, StreamFormat, VideoItem, WatchData};
use once_cell::sync::Lazy;
use reqwest::Client;
use serde_json::{json, Value};
use std::time::Duration;

const INNERTUBE_BASE: &str = "https://www.youtube.com/youtubei/v1";

static HTTP_CLIENT: Lazy<Client> = Lazy::new(|| {
    Client::builder()
        .timeout(Duration::from_secs(15))
        .gzip(true)
        .user_agent("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36")
        .build()
        .expect("Failed to build InnerTube HTTP client")
});

fn web_context() -> Value {
    json!({
        "client": {
            "clientName": "WEB",
            "clientVersion": "2.20240726.00.00",
            "hl": "vi",
            "gl": "VN"
        }
    })
}

fn android_player_context() -> Value {
    json!({
        "client": {
            "clientName": "ANDROID_VR",
            "clientVersion": "1.60.19",
            "deviceMake": "Oculus",
            "deviceModel": "Quest 3",
            "osName": "Android",
            "osVersion": "12L",
            "androidSdkVersion": 32,
            "hl": "vi",
            "gl": "VN"
        }
    })
}

fn extract_text(val: &Value) -> String {
    if let Some(s) = val.get("simpleText").and_then(|v| v.as_str()) {
        return s.to_string();
    }
    if let Some(runs) = val.get("runs").and_then(|v| v.as_array()) {
        return runs
            .iter()
            .filter_map(|r| r.get("text").and_then(|t| t.as_str()))
            .collect::<Vec<_>>()
            .join("");
    }
    if let Some(s) = val.as_str() {
        return s.to_string();
    }
    String::new()
}

fn best_thumbnail(val: &Value) -> String {
    val.get("thumbnails")
        .and_then(|t| t.as_array())
        .and_then(|arr| arr.last())
        .and_then(|t| t.get("url"))
        .and_then(|u| u.as_str())
        .map(|s| {
            if s.starts_with("//") {
                format!("https:{}", s)
            } else {
                s.to_string()
            }
        })
        .unwrap_or_default()
}

fn parse_video_renderer(v: &Value) -> Option<VideoItem> {
    let id = v.get("videoId")?.as_str()?.to_string();
    if id.is_empty() {
        return None;
    }

    let title = extract_text(v.get("title").unwrap_or(&Value::Null));
    let channel_name = extract_text(
        v.get("ownerText")
            .or_else(|| v.get("longBylineText"))
            .or_else(|| v.get("shortBylineText"))
            .unwrap_or(&Value::Null),
    );
    let channel_id = v
        .pointer("/ownerText/runs/0/navigationEndpoint/browseEndpoint/browseId")
        .or_else(|| v.pointer("/shortBylineText/runs/0/navigationEndpoint/browseEndpoint/browseId"))
        .and_then(|s| s.as_str())
        .unwrap_or("")
        .to_string();

    let channel_avatar = best_thumbnail(
        v.pointer("/channelThumbnailSupportedRenderers/channelThumbnailWithLinkRenderer/thumbnail")
            .or_else(|| v.get("channelThumbnail"))
            .unwrap_or(&Value::Null),
    );

    let mut thumbnail = best_thumbnail(v.get("thumbnail").unwrap_or(&Value::Null));
    if thumbnail.is_empty() {
        thumbnail = format!("https://i.ytimg.com/vi/{}/hqdefault.jpg", id);
    }

    let duration = extract_text(v.get("lengthText").unwrap_or(&Value::Null));
    let is_live = duration.is_empty()
        && v.pointer("/badges/0/metadataBadgeRenderer/style")
            .and_then(|s| s.as_str())
            .map(|s| s.contains("LIVE"))
            .unwrap_or(false);

    let views = extract_text(
        v.get("shortViewCountText")
            .or_else(|| v.get("viewCountText"))
            .unwrap_or(&Value::Null),
    );
    let published_time = extract_text(v.get("publishedTimeText").unwrap_or(&Value::Null));

    Some(VideoItem {
        id,
        title,
        channel_name,
        channel_id,
        channel_avatar,
        thumbnail,
        duration: if is_live { "LIVE".to_string() } else { duration },
        views,
        published_time,
        is_short: false,
        is_live,
    })
}

fn collect_videos_recursive(node: &Value, settings: &ReVancedSettings, out: &mut Vec<VideoItem>) {
    if settings.block_feed_ads && adblock::is_ad_item(node) {
        return;
    }
    if settings.hide_shorts && adblock::is_shorts_shelf(node) {
        return;
    }
    if settings.hide_mixes && adblock::is_mix_item(node) {
        return;
    }

    match node {
        Value::Object(map) => {
            if let Some(vr) = map.get("videoRenderer").or_else(|| map.get("compactVideoRenderer")) {
                if let Some(item) = parse_video_renderer(vr) {
                    if !out.iter().any(|existing| existing.id == item.id) {
                        out.push(item);
                    }
                }
                return;
            }
            for (_, v) in map {
                collect_videos_recursive(v, settings, out);
            }
        }
        Value::Array(arr) => {
            for item in arr {
                collect_videos_recursive(item, settings, out);
            }
        }
        _ => {}
    }
}

pub async fn fetch_home_feed(
    category_query: Option<String>,
    settings: &ReVancedSettings,
) -> Result<Vec<VideoItem>, String> {
    if let Some(q) = category_query {
        let trimmed = q.trim();
        if !trimmed.is_empty() && trimmed.to_lowercase() != "all" && trimmed != "Tất cả" {
            return search_videos(trimmed, settings).await;
        }
    }

    let payload = json!({
        "context": web_context(),
        "browseId": "FEwhat_to_watch"
    });

    let mut json_resp: Value = HTTP_CLIENT
        .post(format!("{}/browse?prettyPrint=false", INNERTUBE_BASE))
        .json(&payload)
        .send()
        .await
        .map_err(|e| format!("Network error fetching home feed: {}", e))?
        .json()
        .await
        .map_err(|e| format!("Failed to parse home feed JSON: {}", e))?;

    adblock::strip_ads_from_json(
        &mut json_resp,
        settings.block_feed_ads,
        settings.block_premium_popups,
    );

    let mut videos = Vec::new();
    collect_videos_recursive(&json_resp, settings, &mut videos);

    // Fallback sang Trending nếu Home ẩn danh trả về ít video
    if videos.is_empty() {
        let trending_payload = json!({
            "context": web_context(),
            "browseId": "FEtrending"
        });
        if let Ok(resp) = HTTP_CLIENT
            .post(format!("{}/browse?prettyPrint=false", INNERTUBE_BASE))
            .json(&trending_payload)
            .send()
            .await
        {
            if let Ok(mut t_json) = resp.json::<Value>().await {
                adblock::strip_ads_from_json(
                    &mut t_json,
                    settings.block_feed_ads,
                    settings.block_premium_popups,
                );
                collect_videos_recursive(&t_json, settings, &mut videos);
            }
        }
    }

    if videos.is_empty() {
        if let Ok(fallback_vids) = search_videos("thịnh hành việt nam", settings).await {
            videos = fallback_vids;
        }
    }

    Ok(videos)
}

pub async fn search_videos(
    query: &str,
    settings: &ReVancedSettings,
) -> Result<Vec<VideoItem>, String> {
    let payload = json!({
        "context": web_context(),
        "query": query
    });

    let mut json_resp: Value = HTTP_CLIENT
        .post(format!("{}/search?prettyPrint=false", INNERTUBE_BASE))
        .json(&payload)
        .send()
        .await
        .map_err(|e| format!("Network error searching videos: {}", e))?
        .json()
        .await
        .map_err(|e| format!("Failed to parse search JSON: {}", e))?;

    adblock::strip_ads_from_json(
        &mut json_resp,
        settings.block_feed_ads,
        settings.block_premium_popups,
    );

    let mut videos = Vec::new();
    collect_videos_recursive(&json_resp, settings, &mut videos);
    Ok(videos)
}

fn parse_stream_formats(arr: Option<&Vec<Value>>) -> Vec<StreamFormat> {
    let Some(list) = arr else {
        return Vec::new();
    };
    list.iter()
        .filter_map(|f| {
            let url = f.get("url")?.as_str()?.to_string();
            let itag = f.get("itag").and_then(|v| v.as_u64()).unwrap_or(0) as u32;
            let mime_type = f
                .get("mimeType")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_string();
            let quality_label = f
                .get("qualityLabel")
                .or_else(|| f.get("audioQuality"))
                .and_then(|v| v.as_str())
                .unwrap_or("Auto")
                .to_string();
            let bitrate = f.get("bitrate").and_then(|v| v.as_u64()).unwrap_or(0);
            let width = f.get("width").and_then(|v| v.as_u64()).map(|w| w as u32);
            let height = f.get("height").and_then(|v| v.as_u64()).map(|h| h as u32);
            let is_audio_only = mime_type.starts_with("audio/");
            let has_video = mime_type.starts_with("video/");
            let has_audio = is_audio_only || f.get("audioQuality").is_some();

            Some(StreamFormat {
                itag,
                url,
                mime_type,
                quality_label,
                bitrate,
                width,
                height,
                is_audio_only,
                has_audio,
                has_video,
            })
        })
        .collect()
}

pub async fn fetch_watch_data(
    video_id: &str,
    settings: &ReVancedSettings,
) -> Result<WatchData, String> {
    let player_payload = json!({
        "context": android_player_context(),
        "videoId": video_id,
        "contentCheckOk": true,
        "racyCheckOk": true
    });

    let next_payload = json!({
        "context": web_context(),
        "videoId": video_id
    });

    let sb_cats = settings.active_sponsorblock_categories();

    // Gọi song song 4 API: Player + Next + SponsorBlock + Return YouTube Dislike
    let (player_res, next_res, sb_segments, ryd_data) = tokio::join!(
        HTTP_CLIENT
            .post(format!("{}/player?prettyPrint=false", INNERTUBE_BASE))
            .header("User-Agent", "com.google.android.apps.youtube.vr.oculus/1.60.19 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip")
            .json(&player_payload)
            .send(),
        HTTP_CLIENT
            .post(format!("{}/next?prettyPrint=false", INNERTUBE_BASE))
            .json(&next_payload)
            .send(),
        sponsorblock::fetch_segments(video_id, &sb_cats),
        async {
            if settings.ryd_enabled {
                ryd::fetch_dislikes(video_id).await
            } else {
                None
            }
        }
    );

    let mut player_json: Value = player_res
        .map_err(|e| format!("Player API network error: {}", e))?
        .json()
        .await
        .map_err(|e| format!("Player API parse error: {}", e))?;

    // Chặn 100% quảng cáo Pre-roll / Mid-roll / Post-roll ở tầng Rust
    adblock::strip_ads_from_json(
        &mut player_json,
        settings.block_video_ads,
        settings.block_premium_popups,
    );

    let details = player_json.get("videoDetails").unwrap_or(&Value::Null);
    let mut title = details
        .get("title")
        .and_then(|v| v.as_str())
        .unwrap_or("Untitled Video")
        .to_string();
    let description = details
        .get("shortDescription")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();
    let mut author = details
        .get("author")
        .and_then(|v| v.as_str())
        .unwrap_or("Unknown Channel")
        .to_string();
    let channel_id = details
        .get("channelId")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();
    let mut views = details
        .get("viewCount")
        .and_then(|v| v.as_str())
        .unwrap_or("0")
        .to_string();

    let streaming_data = player_json.get("streamingData").unwrap_or(&Value::Null);
    let combined_streams = parse_stream_formats(
        streaming_data.get("formats").and_then(|v| v.as_array()),
    );
    let adaptive = parse_stream_formats(
        streaming_data
            .get("adaptiveFormats")
            .and_then(|v| v.as_array()),
    );

    let video_streams: Vec<StreamFormat> = adaptive
        .iter()
        .filter(|s| s.has_video && !s.is_audio_only)
        .cloned()
        .collect();
    let audio_streams: Vec<StreamFormat> = adaptive
        .iter()
        .filter(|s| s.is_audio_only)
        .cloned()
        .collect();
    let hls_url = streaming_data
        .get("hlsManifestUrl")
        .and_then(|v| v.as_str())
        .map(|s| s.to_string());

    let mut channel_avatar = String::new();
    let mut subscriber_count = String::new();
    let mut published_date = String::new();
    let mut likes = ryd_data
        .as_ref()
        .map(|r| r.likes.to_string())
        .unwrap_or_else(|| "Like".to_string());
    let mut related_videos = Vec::new();
    let comments: Vec<CommentItem> = Vec::new();

    if let Ok(resp) = next_res {
        if let Ok(mut next_json) = resp.json::<Value>().await {
            adblock::strip_ads_from_json(
                &mut next_json,
                settings.block_feed_ads,
                settings.block_premium_popups,
            );

            if let Some(contents) = next_json
                .pointer("/contents/twoColumnWatchNextResults/results/results/contents")
                .and_then(|c| c.as_array())
            {
                for c in contents {
                    if let Some(primary) = c.get("videoPrimaryInfoRenderer") {
                        let next_title = extract_text(primary.get("title").unwrap_or(&Value::Null));
                        if !next_title.is_empty() && (title == "Untitled Video" || title.is_empty()) {
                            title = next_title;
                        }
                        let next_views = extract_text(
                            primary
                                .pointer("/viewCount/videoViewCountRenderer/shortViewCount")
                                .or_else(|| primary.pointer("/viewCount/videoViewCountRenderer/viewCount"))
                                .unwrap_or(&Value::Null),
                        );
                        if !next_views.is_empty() && (views == "0" || views.is_empty()) {
                            views = next_views;
                        }
                        published_date = extract_text(
                            primary.get("dateText").unwrap_or(&Value::Null),
                        );
                        if let Some(like_txt) = primary
                            .pointer("/videoActions/menuRenderer/topLevelButtons/0/segmentedLikeDislikeButtonViewModel/likeButtonViewModel/likeButtonViewModel/toggleButtonViewModel/toggleButtonViewModel/defaultButtonViewModel/buttonViewModel/title")
                            .and_then(|t| t.as_str())
                        {
                            if !like_txt.is_empty() {
                                likes = like_txt.to_string();
                            }
                        }
                    }
                    if let Some(secondary) = c.get("videoSecondaryInfoRenderer") {
                        if let Some(owner) = secondary.pointer("/owner/videoOwnerRenderer") {
                            let next_author = extract_text(owner.get("title").unwrap_or(&Value::Null));
                            if !next_author.is_empty() && (author == "Unknown Channel" || author.is_empty()) {
                                author = next_author;
                            }
                            channel_avatar = best_thumbnail(
                                owner.get("thumbnail").unwrap_or(&Value::Null),
                            );
                            subscriber_count = extract_text(
                                owner.get("subscriberCountText").unwrap_or(&Value::Null),
                            );
                        }
                    }
                }
            }

            if let Some(secondary_results) = next_json
                .pointer("/contents/twoColumnWatchNextResults/secondaryResults/secondaryResults/results")
            {
                collect_videos_recursive(secondary_results, settings, &mut related_videos);
            }
        }
    }

    if related_videos.is_empty() {
        let q = if title != "Untitled Video" && !title.is_empty() {
            title.clone()
        } else {
            "âm nhạc việt nam".to_string()
        };
        if let Ok(mut found) = search_videos(&q, settings).await {
            found.retain(|v| v.id != video_id);
            found.truncate(12);
            related_videos = found;
        }
    }

    Ok(WatchData {
        video_id: video_id.to_string(),
        title,
        description,
        channel: ChannelInfo {
            id: channel_id,
            name: author,
            avatar: channel_avatar,
            subscriber_count,
        },
        views,
        published_date,
        likes,
        dislikes: ryd_data.map(|r| r.dislikes),
        combined_streams,
        video_streams,
        audio_streams,
        hls_url,
        embed_url: format!("https://www.youtube-nocookie.com/embed/{}?autoplay=1&playsinline=1&rel=0&enablejsapi=1", video_id),
        sponsor_segments: sb_segments,
        related_videos,
        comments,
    })
}
