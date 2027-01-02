mod browser;
mod security;
mod storage;

use browser::{BrowserEngineState, ViewportBounds};
use chrono::Utc;
use security::{normalize_input, NormalizedUrl, TrustZone};
use storage::{
    BookmarkItem, BrowserSettings, ErrorLogItem, HistoryItem, LocalBrowserStore, StorageState,
};
use tauri::{AppHandle, Manager, State};

#[tauri::command]
fn normalize_url_cmd(input: String, search_engine: String) -> NormalizedUrl {
    normalize_input(&input, &search_engine)
}

#[tauri::command]
async fn tab_navigate_cmd(
    app: AppHandle,
    tab_id: String,
    url: String,
    bounds: ViewportBounds,
) -> Result<TrustZone, String> {
    browser::open_or_navigate_tab(&app, &tab_id, &url, bounds)
}

#[tauri::command]
async fn tab_show_cmd(app: AppHandle, tab_id: String, bounds: ViewportBounds) -> Result<(), String> {
    browser::show_tab(&app, &tab_id, bounds)
}

#[tauri::command]
async fn tab_set_bounds_cmd(
    app: AppHandle,
    tab_id: String,
    bounds: ViewportBounds,
) -> Result<(), String> {
    browser::set_tab_bounds(&app, &tab_id, bounds)
}

#[tauri::command]
async fn tab_hide_all_cmd(app: AppHandle) -> Result<(), String> {
    browser::hide_all_tab_webviews(&app)
}

#[tauri::command]
async fn tab_close_cmd(app: AppHandle, tab_id: String) -> Result<(), String> {
    browser::close_tab(&app, &tab_id)
}

#[tauri::command]
async fn tab_action_cmd(app: AppHandle, tab_id: String, action: String) -> Result<(), String> {
    browser::eval_tab_action(&app, &tab_id, &action)
}

#[tauri::command]
fn load_store_cmd(storage: State<StorageState>) -> Result<LocalBrowserStore, String> {
    let store = storage.store.lock().map_err(|e| e.to_string())?;
    Ok(store.clone())
}

#[tauri::command]
fn save_settings_cmd(
    storage: State<StorageState>,
    settings: BrowserSettings,
) -> Result<BrowserSettings, String> {
    let mut store = storage.store.lock().map_err(|e| e.to_string())?;
    store.settings = settings.clone();
    storage.persist(&store)?;
    Ok(settings)
}

#[tauri::command]
fn add_bookmark_cmd(
    storage: State<StorageState>,
    church_id: String,
    title: String,
    url: String,
    folder: String,
) -> Result<BookmarkItem, String> {
    let mut store = storage.store.lock().map_err(|e| e.to_string())?;
    let item = BookmarkItem {
        id: format!("bm-{}", Utc::now().timestamp_millis()),
        church_id,
        title,
        url,
        folder,
        created_at: Utc::now().to_rfc3339(),
    };
    store.bookmarks.insert(0, item.clone());
    storage.persist(&store)?;
    Ok(item)
}

#[tauri::command]
fn remove_bookmark_cmd(storage: State<StorageState>, id: String) -> Result<(), String> {
    let mut store = storage.store.lock().map_err(|e| e.to_string())?;
    store.bookmarks.retain(|b| b.id != id);
    storage.persist(&store)?;
    Ok(())
}

#[tauri::command]
fn record_history_cmd(
    storage: State<StorageState>,
    church_id: String,
    title: String,
    url: String,
) -> Result<HistoryItem, String> {
    let mut store = storage.store.lock().map_err(|e| e.to_string())?;
    let item = HistoryItem {
        id: format!("his-{}", Utc::now().timestamp_millis()),
        church_id,
        title,
        url,
        visited_at: Utc::now().to_rfc3339(),
    };
    store.history.insert(0, item.clone());
    store.history.truncate(200);
    storage.persist(&store)?;
    Ok(item)
}

#[tauri::command]
fn clear_history_cmd(storage: State<StorageState>, church_id: Option<String>) -> Result<(), String> {
    let mut store = storage.store.lock().map_err(|e| e.to_string())?;
    if let Some(cid) = church_id {
        store.history.retain(|h| h.church_id != cid);
    } else {
        store.history.clear();
    }
    storage.persist(&store)?;
    Ok(())
}

#[tauri::command]
fn log_error_cmd(
    storage: State<StorageState>,
    level: String,
    source: String,
    message: String,
) -> Result<ErrorLogItem, String> {
    let mut store = storage.store.lock().map_err(|e| e.to_string())?;
    let item = ErrorLogItem {
        id: format!("err-{}", Utc::now().timestamp_millis()),
        level,
        source,
        message,
        timestamp: Utc::now().to_rfc3339(),
    };
    store.error_logs.insert(0, item.clone());
    store.error_logs.truncate(100);
    storage.persist(&store)?;
    Ok(item)
}

#[tauri::command]
async fn clear_sensitive_session_cmd(app: AppHandle, storage: State<'_, StorageState>) -> Result<(), String> {
    // Close all active tab webviews to drop in-memory session state on shared PC logout
    let engine = app.state::<BrowserEngineState>();
    let labels: Vec<String> = {
        let mut set = engine.active_webviews.lock().map_err(|e| e.to_string())?;
        let all: Vec<String> = set.iter().cloned().collect();
        set.clear();
        all
    };
    for label in labels {
        if let Some(wv) = app.get_webview(&label) {
            let _ = wv.close();
        }
    }
    if let Ok(mut vis) = engine.visible_tab_id.lock() {
        *vis = None;
    }
    if let Ok(mut counts) = engine.blocked_counts.lock() {
        counts.clear();
    }

    let mut store = storage.store.lock().map_err(|e| e.to_string())?;
    if store.settings.shared_pc_mode {
        store.history.clear();
        storage.persist(&store)?;
    }
    Ok(())
}

#[tauri::command]
fn get_app_meta_cmd() -> serde_json::Value {
    serde_json::json!({
        "name": "Hanabok Browser",
        "version": env!("CARGO_PKG_VERSION"),
        "engine": "Tauri v2 + Wry (WebView2 Evergreen)",
        "os": std::env::consts::OS,
        "arch": std::env::consts::ARCH
    })
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let storage = StorageState::init(app.handle());
            app.manage(storage);
            app.manage(BrowserEngineState::default());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            normalize_url_cmd,
            tab_navigate_cmd,
            tab_show_cmd,
            tab_set_bounds_cmd,
            tab_hide_all_cmd,
            tab_close_cmd,
            tab_action_cmd,
            browser::youtube_skip_cmd,
            browser::open_in_freetube_cmd,
            browser::resume_youtube_video_cmd,
            browser::set_adblock_enabled_cmd,
            browser::get_adblock_enabled_cmd,
            load_store_cmd,
            save_settings_cmd,
            add_bookmark_cmd,
            remove_bookmark_cmd,
            record_history_cmd,
            clear_history_cmd,
            log_error_cmd,
            clear_sensitive_session_cmd,
            get_app_meta_cmd
        ])
        .run(tauri::generate_context!())
        .expect("Hanabok Browser 실행 중 오류가 발생했습니다.");
}
