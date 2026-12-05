use serde_json::Value;

const AD_OBJECT_KEYS: &[&str] = &[
    "adPlacements",
    "playerAds",
    "adSlots",
    "adBreakHeartbeatParams",
    "adParams",
    "promotedSparklesWebRenderer",
    "promotedSparklesTextSearchRenderer",
    "promotedVideoRenderer",
    "displayAdRenderer",
    "bannerPromoRenderer",
    "mealbarPromoRenderer",
    "statementBannerRenderer",
    "inFeedAdLayoutRenderer",
    "adSlotRenderer",
    "brandVideoSingletonRenderer",
    "companionSlots",
    "actionCompanionAdRenderer",
    "sparklesTextSearchRenderer",
    "primetimePromoRenderer",
    "playerLegacyDesktopWatchAdsRenderer",
    "enforcementMessageViewModel",
];

const PREMIUM_POPUP_KEYS: &[&str] = &[
    "mealbarPromoRenderer",
    "bannerPromoRenderer",
    "statementBannerRenderer",
    "upsellDialogRenderer",
    "interstitialPromoRenderer",
];

/// Đệ quy loại bỏ toàn bộ các node quảng cáo & popup Premium khỏi JSON InnerTube
pub fn strip_ads_from_json(value: &mut Value, strip_video_ads: bool, strip_premium: bool) {
    match value {
        Value::Object(map) => {
            if strip_video_ads {
                for key in AD_OBJECT_KEYS {
                    map.remove(*key);
                }
            }
            if strip_premium {
                for key in PREMIUM_POPUP_KEYS {
                    map.remove(*key);
                }
            }
            for (_, v) in map.iter_mut() {
                strip_ads_from_json(v, strip_video_ads, strip_premium);
            }
        }
        Value::Array(arr) => {
            arr.retain(|item| !is_ad_item(item));
            for item in arr.iter_mut() {
                strip_ads_from_json(item, strip_video_ads, strip_premium);
            }
        }
        _ => {}
    }
}

/// Kiểm tra một phần tử trong Feed / Search / Related có phải quảng cáo không
pub fn is_ad_item(item: &Value) -> bool {
    let Some(obj) = item.as_object() else {
        return false;
    };

    for key in AD_OBJECT_KEYS {
        if obj.contains_key(*key) {
            return true;
        }
    }

    if let Some(content) = obj
        .get("richItemRenderer")
        .and_then(|r| r.get("content"))
        .and_then(|c| c.as_object())
    {
        for key in AD_OBJECT_KEYS {
            if content.contains_key(*key) {
                return true;
            }
        }
    }

    false
}

/// Kiểm tra phần tử có phải kệ Shorts hoặc video Shorts không
pub fn is_shorts_shelf(item: &Value) -> bool {
    let Some(obj) = item.as_object() else {
        return false;
    };
    if obj.contains_key("reelShelfRenderer") || obj.contains_key("reelItemRenderer") {
        return true;
    }
    if let Some(rich_section) = obj.get("richSectionRenderer").and_then(|r| r.get("content")) {
        if rich_section.get("richShelfRenderer").is_some() {
            if let Some(title) = rich_section
                .pointer("/richShelfRenderer/title/runs/0/text")
                .and_then(|t| t.as_str())
            {
                if title.to_lowercase().contains("shorts") {
                    return true;
                }
            }
            if rich_section
                .pointer("/richShelfRenderer/contents/0/richItemRenderer/content/reelItemRenderer")
                .is_some()
                || rich_section
                    .pointer("/richShelfRenderer/contents/0/richItemRenderer/content/shortsLockupViewModel")
                    .is_some()
            {
                return true;
            }
        }
    }
    false
}

/// Kiểm tra phần tử có phải Mix / Radio playlist không
pub fn is_mix_item(item: &Value) -> bool {
    let Some(obj) = item.as_object() else {
        return false;
    };
    if obj.contains_key("radioRenderer") || obj.contains_key("compactRadioRenderer") {
        return true;
    }
    if let Some(content) = obj
        .get("richItemRenderer")
        .and_then(|r| r.get("content"))
        .and_then(|c| c.as_object())
    {
        if content.contains_key("radioRenderer") {
            return true;
        }
    }
    false
}
