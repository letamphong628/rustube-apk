use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VideoItem {
    pub id: String,
    pub title: String,
    pub channel_name: String,
    pub channel_id: String,
    pub channel_avatar: String,
    pub thumbnail: String,
    pub duration: String,
    pub views: String,
    pub published_time: String,
    pub is_short: bool,
    pub is_live: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChannelInfo {
    pub id: String,
    pub name: String,
    pub avatar: String,
    pub subscriber_count: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CommentItem {
    pub id: String,
    pub author: String,
    pub author_avatar: String,
    pub text: String,
    pub published_time: String,
    pub like_count: String,
    pub is_pinned: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StreamFormat {
    pub itag: u32,
    pub url: String,
    pub mime_type: String,
    pub quality_label: String,
    pub bitrate: u64,
    pub width: Option<u32>,
    pub height: Option<u32>,
    pub is_audio_only: bool,
    pub has_audio: bool,
    pub has_video: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SponsorSegment {
    pub uuid: String,
    pub category: String,
    pub start_time: f64,
    pub end_time: f64,
    pub action_type: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DislikeData {
    pub likes: u64,
    pub dislikes: u64,
    pub rating: f64,
    pub view_count: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WatchData {
    pub video_id: String,
    pub title: String,
    pub description: String,
    pub channel: ChannelInfo,
    pub views: String,
    pub published_date: String,
    pub likes: String,
    pub dislikes: Option<u64>,
    pub combined_streams: Vec<StreamFormat>,
    pub video_streams: Vec<StreamFormat>,
    pub audio_streams: Vec<StreamFormat>,
    pub hls_url: Option<String>,
    pub embed_url: String,
    pub sponsor_segments: Vec<SponsorSegment>,
    pub related_videos: Vec<VideoItem>,
    pub comments: Vec<CommentItem>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HistoryItem {
    pub id: String,
    pub title: String,
    pub channel_name: String,
    pub thumbnail: String,
    pub watched_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PlaylistItem {
    pub id: String,
    pub name: String,
    pub videos: Vec<HistoryItem>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct AccountProfile {
    pub signed_in: bool,
    pub name: String,
    pub handle: String,
    pub email: String,
    pub avatar: String,
}
