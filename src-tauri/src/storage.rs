use chrono::Utc;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::{AppHandle, Manager};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BookmarkItem {
    pub id: String,
    pub church_id: String,
    pub title: String,
    pub url: String,
    pub folder: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HistoryItem {
    pub id: String,
    pub church_id: String,
    pub title: String,
    pub url: String,
    pub visited_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DownloadItem {
    pub id: String,
    pub file_name: String,
    pub url: String,
    pub file_path: String,
    pub status: String,
    pub started_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ErrorLogItem {
    pub id: String,
    pub level: String,
    pub source: String,
    pub message: String,
    pub timestamp: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BrowserSettings {
    pub theme: String,
    pub search_engine: String,
    pub home_url: String,
    pub active_church_id: String,
    pub sidebar_collapsed: bool,
    pub shared_pc_mode: bool,
    pub font_scale: f32,
}

impl Default for BrowserSettings {
    fn default() -> Self {
        Self {
            theme: "light".to_string(),
            search_engine: "google".to_string(),
            home_url: "hanabok://home".to_string(),
            active_church_id: "saenuree3".to_string(),
            sidebar_collapsed: false,
            shared_pc_mode: false,
            font_scale: 1.0,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct LocalBrowserStore {
    pub bookmarks: Vec<BookmarkItem>,
    pub history: Vec<HistoryItem>,
    pub downloads: Vec<DownloadItem>,
    pub error_logs: Vec<ErrorLogItem>,
    pub settings: BrowserSettings,
}

pub struct StorageState {
    pub store: Mutex<LocalBrowserStore>,
    pub file_path: PathBuf,
}

impl StorageState {
    pub fn init(app: &AppHandle) -> Self {
        let dir = app
            .path()
            .app_data_dir()
            .unwrap_or_else(|_| PathBuf::from("."));
        let _ = fs::create_dir_all(&dir);
        let file_path = dir.join("hanabok_browser_state.json");

        let store = if file_path.exists() {
            fs::read_to_string(&file_path)
                .ok()
                .and_then(|raw| serde_json::from_str::<LocalBrowserStore>(&raw).ok())
                .unwrap_or_else(Self::seed_default)
        } else {
            Self::seed_default()
        };

        Self {
            store: Mutex::new(store),
            file_path,
        }
    }

    fn seed_default() -> LocalBrowserStore {
        let now = Utc::now().to_rfc3339();
        LocalBrowserStore {
            bookmarks: vec![
                BookmarkItem {
                    id: "bm-1".to_string(),
                    church_id: "saenuree3".to_string(),
                    title: "하나복 OS 대시보드".to_string(),
                    url: "hanabok://home".to_string(),
                    folder: "업무 기본".to_string(),
                    created_at: now.clone(),
                },
                BookmarkItem {
                    id: "bm-2".to_string(),
                    church_id: "saenuree3".to_string(),
                    title: "하나복 Office".to_string(),
                    url: "https://office.hanabok.kr".to_string(),
                    folder: "하나복 앱".to_string(),
                    created_at: now.clone(),
                },
                BookmarkItem {
                    id: "bm-3".to_string(),
                    church_id: "saenuree3".to_string(),
                    title: "하나복 ERP (재정·회계)".to_string(),
                    url: "https://erp.hanabok.kr".to_string(),
                    folder: "하나복 앱".to_string(),
                    created_at: now.clone(),
                },
                BookmarkItem {
                    id: "bm-4".to_string(),
                    church_id: "saenuree3".to_string(),
                    title: "네이버 (외부 웹 테스트)".to_string(),
                    url: "https://www.naver.com".to_string(),
                    folder: "외부 웹".to_string(),
                    created_at: now,
                },
            ],
            history: vec![],
            downloads: vec![],
            error_logs: vec![],
            settings: BrowserSettings::default(),
        }
    }

    pub fn persist(&self, store: &LocalBrowserStore) -> Result<(), String> {
        let json = serde_json::to_string_pretty(store).map_err(|e| e.to_string())?;
        fs::write(&self.file_path, json).map_err(|e| e.to_string())
    }
}
