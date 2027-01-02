use crate::security::{classify_url, TrustZone};
use crate::storage::{DownloadItem, StorageState};
use chrono::Utc;
use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::path::PathBuf;
use std::process::Command;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use tauri::{
    webview::DownloadEvent, AppHandle, Emitter, LogicalPosition, LogicalSize, Manager,
    WebviewBuilder, WebviewUrl,
};
use url::Url;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ViewportBounds {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TabNavigatedPayload {
    pub tab_id: String,
    pub url: String,
    pub trust_zone: TrustZone,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TabTitlePayload {
    pub tab_id: String,
    pub title: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TabFullscreenPayload {
    pub tab_id: String,
    pub fullscreen: bool,
}

pub struct BrowserEngineState {
    pub active_webviews: Mutex<HashSet<String>>,
    pub visible_tab_id: Mutex<Option<String>>,
    pub fullscreen_tab_id: Mutex<Option<String>>,
    pub window_was_fullscreen: Mutex<bool>,
    pub freetube_launch_in_progress: AtomicBool,
}

impl Default for BrowserEngineState {
    fn default() -> Self {
        Self {
            active_webviews: Mutex::new(HashSet::new()),
            visible_tab_id: Mutex::new(None),
            fullscreen_tab_id: Mutex::new(None),
            window_was_fullscreen: Mutex::new(false),
            freetube_launch_in_progress: AtomicBool::new(false),
        }
    }
}

fn exit_fullscreen_if_needed(app: &AppHandle, tab_id: Option<&str>) {
    let state = app.state::<BrowserEngineState>();
    let exited_tab = {
        let mut fs = match state.fullscreen_tab_id.lock() {
            Ok(g) => g,
            Err(_) => return,
        };
        let matches = match (fs.as_deref(), tab_id) {
            (Some(_), None) => true,
            (Some(current), Some(target)) => current == target,
            (None, _) => false,
        };
        if matches {
            fs.take()
        } else {
            None
        }
    };

    if let Some(tid) = exited_tab {
        let restore_fs = state
            .window_was_fullscreen
            .lock()
            .map(|g| *g)
            .unwrap_or(false);
        if let Some(main_window) = app.get_window("main") {
            let _ = main_window.set_fullscreen(restore_fs);
        }
        let _ = app.emit(
            "tab-fullscreen-changed",
            TabFullscreenPayload {
                tab_id: tid,
                fullscreen: false,
            },
        );
    }
}

#[cfg(target_os = "windows")]
fn attach_fullscreen_listener(app: AppHandle, tab_id: String, child: &tauri::Webview) {
    use webview2_com::ContainsFullScreenElementChangedEventHandler;
    use windows_core::BOOL;

    let _ = child.with_webview(move |platform_webview| {
        let Ok(core_webview) = (unsafe { platform_webview.controller().CoreWebView2() }) else {
            return;
        };
        let app_fs = app.clone();
        let tab_id_fs = tab_id.clone();
        let handler = ContainsFullScreenElementChangedEventHandler::create(Box::new(
            move |sender, _args| {
                let mut is_fs = false;
                if let Some(wv2) = sender {
                    let mut flag = BOOL::default();
                    if unsafe { wv2.ContainsFullScreenElement(&mut flag) }.is_ok() {
                        is_fs = flag.as_bool();
                    }
                }

                let state = app_fs.state::<BrowserEngineState>();
                if is_fs {
                    let already_fs = state
                        .fullscreen_tab_id
                        .lock()
                        .map(|g| g.is_some())
                        .unwrap_or(false);
                    if !already_fs {
                        if let Some(main_window) = app_fs.get_window("main") {
                            let prev = main_window.is_fullscreen().unwrap_or(false);
                            if let Ok(mut was) = state.window_was_fullscreen.lock() {
                                *was = prev;
                            }
                            let _ = main_window.set_fullscreen(true);
                        }
                    }
                    if let Ok(mut fs) = state.fullscreen_tab_id.lock() {
                        *fs = Some(tab_id_fs.clone());
                    }
                    let _ = app_fs.emit(
                        "tab-fullscreen-changed",
                        TabFullscreenPayload {
                            tab_id: tab_id_fs.clone(),
                            fullscreen: true,
                        },
                    );
                } else {
                    exit_fullscreen_if_needed(&app_fs, Some(&tab_id_fs));
                }
                Ok(())
            },
        ));
        let mut token = 0i64;
        let _ = unsafe {
            core_webview.add_ContainsFullScreenElementChanged(&handler, &mut token)
        };
    });
}

#[cfg(not(target_os = "windows"))]
fn attach_fullscreen_listener(_app: AppHandle, _tab_id: String, _child: &tauri::Webview) {}

fn webview_label(tab_id: &str) -> String {
    format!("tab-{tab_id}")
}

pub fn hide_all_tab_webviews(app: &AppHandle) -> Result<(), String> {
    let state = app.state::<BrowserEngineState>();
    let labels: Vec<String> = {
        let set = state.active_webviews.lock().map_err(|e| e.to_string())?;
        set.iter().cloned().collect()
    };

    for label in labels {
        if let Some(wv) = app.get_webview(&label) {
            let _ = wv.hide();
        }
    }

    if let Ok(mut vis) = state.visible_tab_id.lock() {
        *vis = None;
    }
    exit_fullscreen_if_needed(app, None);
    Ok(())
}

pub fn open_or_navigate_tab(
    app: &AppHandle,
    tab_id: &str,
    raw_url: &str,
    bounds: ViewportBounds,
) -> Result<TrustZone, String> {
    let trust_zone = classify_url(raw_url);
    if trust_zone == TrustZone::InternalPage {
        hide_all_tab_webviews(app)?;
        return Ok(TrustZone::InternalPage);
    }
    if trust_zone == TrustZone::Blocked {
        return Err("보안 정책에 의해 차단된 URL 스킴입니다.".to_string());
    }

    let parsed = Url::parse(raw_url).map_err(|e| format!("유효하지 않은 URL: {e}"))?;
    let label = webview_label(tab_id);

    // Hide other tab webviews first
    hide_all_tab_webviews(app)?;

    if let Some(existing) = app.get_webview(&label) {
        existing
            .set_position(LogicalPosition::new(bounds.x, bounds.y))
            .map_err(|e| e.to_string())?;
        existing
            .set_size(LogicalSize::new(
                bounds.width.max(100.0),
                bounds.height.max(100.0),
            ))
            .map_err(|e| e.to_string())?;
        existing.navigate(parsed).map_err(|e| e.to_string())?;
        existing.show().map_err(|e| e.to_string())?;
        let _ = existing.set_focus();
    } else {
        let main_window = app
            .get_window("main")
            .ok_or_else(|| "메인 브라우저 창을 찾을 수 없습니다.".to_string())?;

        let tab_id_nav = tab_id.to_string();
        let app_nav = app.clone();

        let tab_id_title = tab_id.to_string();
        let app_title = app.clone();

        let app_dl = app.clone();

        // Child webview label is "tab-<id>", which is intentionally NOT in capabilities/default.json.
        // External web content therefore has ZERO access to Tauri IPC commands.
        // Note: Do NOT call .auto_resize() because React ResizeObserver syncs exact viewport bounds.
        let builder = WebviewBuilder::new(&label, WebviewUrl::External(parsed))
            .on_navigation(move |url| {
                let url_str = url.as_str();
                let zone = classify_url(url_str);
                if zone == TrustZone::Blocked {
                    return false;
                }
                let _ = app_nav.emit(
                    "tab-navigated",
                    TabNavigatedPayload {
                        tab_id: tab_id_nav.clone(),
                        url: url_str.to_string(),
                        trust_zone: zone,
                    },
                );
                true
            })
            .on_document_title_changed(move |_webview, title| {
                let _ = app_title.emit(
                    "tab-title-changed",
                    TabTitlePayload {
                        tab_id: tab_id_title.clone(),
                        title,
                    },
                );
            })
            .on_download(move |_webview, event| {
                match event {
                    DownloadEvent::Requested { url, destination } => {
                        let file_name = destination
                            .file_name()
                            .map(|n| n.to_string_lossy().to_string())
                            .unwrap_or_else(|| "download".to_string());
                        let item = DownloadItem {
                            id: format!("dl-{}", Utc::now().timestamp_millis()),
                            file_name,
                            url: url.to_string(),
                            file_path: destination.to_string_lossy().to_string(),
                            status: "downloading".to_string(),
                            started_at: Utc::now().to_rfc3339(),
                        };
                        let storage = app_dl.state::<StorageState>();
                        if let Ok(mut store) = storage.store.lock() {
                            store.downloads.insert(0, item.clone());
                            let _ = storage.persist(&store);
                        }
                        let _ = app_dl.emit("download-updated", item);
                    }
                    DownloadEvent::Finished {
                        url,
                        path,
                        success,
                    } => {
                        let path_str = path
                            .map(|p| p.to_string_lossy().to_string())
                            .unwrap_or_default();
                        let storage = app_dl.state::<StorageState>();
                        if let Ok(mut store) = storage.store.lock() {
                            if let Some(found) = store
                                .downloads
                                .iter_mut()
                                .find(|d| d.url == url.as_str() && d.status == "downloading")
                            {
                                found.status = if success {
                                    "completed".to_string()
                                } else {
                                    "failed".to_string()
                                };
                                if !path_str.is_empty() {
                                    found.file_path = path_str;
                                }
                                let updated = found.clone();
                                let _ = storage.persist(&store);
                                let _ = app_dl.emit("download-updated", updated);
                            }
                        };
                    }
                    _ => {}
                }
                true
            });

        let child = main_window
            .add_child(
                builder,
                LogicalPosition::new(bounds.x, bounds.y),
                LogicalSize::new(bounds.width.max(100.0), bounds.height.max(100.0)),
            )
            .map_err(|e| format!("웹뷰 생성 실패: {e}"))?;
        attach_fullscreen_listener(app.clone(), tab_id.to_string(), &child);
        let _ = child.show();
        let _ = child.set_focus();

        let state = app.state::<BrowserEngineState>();
        if let Ok(mut set) = state.active_webviews.lock() {
            set.insert(label);
        };
    }

    let state = app.state::<BrowserEngineState>();
    if let Ok(mut vis) = state.visible_tab_id.lock() {
        *vis = Some(tab_id.to_string());
    }

    Ok(trust_zone)
}

pub fn set_tab_bounds(
    app: &AppHandle,
    tab_id: &str,
    bounds: ViewportBounds,
) -> Result<(), String> {
    let label = webview_label(tab_id);
    if let Some(wv) = app.get_webview(&label) {
        wv.set_position(LogicalPosition::new(bounds.x, bounds.y))
            .map_err(|e| e.to_string())?;
        wv.set_size(LogicalSize::new(
            bounds.width.max(100.0),
            bounds.height.max(100.0),
        ))
        .map_err(|e| e.to_string())?;
    }
    Ok(())
}

pub fn show_tab(app: &AppHandle, tab_id: &str, bounds: ViewportBounds) -> Result<(), String> {
    hide_all_tab_webviews(app)?;
    let label = webview_label(tab_id);
    if let Some(wv) = app.get_webview(&label) {
        wv.set_position(LogicalPosition::new(bounds.x, bounds.y))
            .map_err(|e| e.to_string())?;
        wv.set_size(LogicalSize::new(
            bounds.width.max(100.0),
            bounds.height.max(100.0),
        ))
        .map_err(|e| e.to_string())?;
        wv.show().map_err(|e| e.to_string())?;
        let _ = wv.set_focus();
        let state = app.state::<BrowserEngineState>();
        if let Ok(mut vis) = state.visible_tab_id.lock() {
            *vis = Some(tab_id.to_string());
        };
    }
    Ok(())
}

pub fn close_tab(app: &AppHandle, tab_id: &str) -> Result<(), String> {
    let label = webview_label(tab_id);
    if let Some(wv) = app.get_webview(&label) {
        let _ = wv.close();
    }
    let state = app.state::<BrowserEngineState>();
    if let Ok(mut set) = state.active_webviews.lock() {
        set.remove(&label);
    }
    if let Ok(mut vis) = state.visible_tab_id.lock() {
        if vis.as_deref() == Some(tab_id) {
            *vis = None;
        }
    }
    exit_fullscreen_if_needed(app, Some(tab_id));
    Ok(())
}

#[derive(Debug, Deserialize)]
struct YoutubeSkipProbe {
    status: String,
    x: Option<f64>,
    y: Option<f64>,
}

#[cfg(target_os = "windows")]
async fn dispatch_cdp_click(wv: &tauri::Webview, x: f64, y: f64) -> Result<(), String> {
    use webview2_com::CallDevToolsProtocolMethodCompletedHandler;
    use windows_core::HSTRING;

    let moved_params = serde_json::json!({
        "type": "mouseMoved",
        "x": x,
        "y": y,
        "button": "none",
        "buttons": 0,
        "pointerType": "mouse"
    })
    .to_string();
    let pressed_params = serde_json::json!({
        "type": "mousePressed",
        "x": x,
        "y": y,
        "button": "left",
        "buttons": 1,
        "clickCount": 1,
        "pointerType": "mouse"
    })
    .to_string();
    let released_params = serde_json::json!({
        "type": "mouseReleased",
        "x": x,
        "y": y,
        "button": "left",
        "buttons": 0,
        "clickCount": 1,
        "pointerType": "mouse"
    })
    .to_string();

    let (tx, mut rx) = tauri::async_runtime::channel::<Result<(), String>>(1);

    wv.with_webview(move |platform_webview| {
        let result: Result<(), String> = (|| {
            let core_webview = unsafe {
                platform_webview
                    .controller()
                    .CoreWebView2()
                    .map_err(|e| e.to_string())?
            };
            let method = HSTRING::from("Input.dispatchMouseEvent");
            let noop_1 = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(|_, _| Ok(())));
            let noop_2 = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(|_, _| Ok(())));
            let tx_done = tx.clone();
            let done_handler =
                CallDevToolsProtocolMethodCompletedHandler::create(Box::new(move |hr, _json| {
                    let res = hr.map_err(|e| e.to_string());
                    let _ = tx_done.try_send(res);
                    Ok(())
                }));

            unsafe {
                core_webview
                    .CallDevToolsProtocolMethod(&method, &HSTRING::from(&moved_params), &noop_1)
                    .map_err(|e| e.to_string())?;
                core_webview
                    .CallDevToolsProtocolMethod(&method, &HSTRING::from(&pressed_params), &noop_2)
                    .map_err(|e| e.to_string())?;
                core_webview
                    .CallDevToolsProtocolMethod(
                        &method,
                        &HSTRING::from(&released_params),
                        &done_handler,
                    )
                    .map_err(|e| e.to_string())?;
            }
            Ok(())
        })();

        if let Err(err) = result {
            let _ = tx.try_send(Err(err));
        }
    })
    .map_err(|e| e.to_string())?;

    rx.recv()
        .await
        .unwrap_or_else(|| Err("CDP 클릭 응답을 받지 못했습니다.".into()))
}

#[cfg(not(target_os = "windows"))]
async fn dispatch_cdp_click(_wv: &tauri::Webview, _x: f64, _y: f64) -> Result<(), String> {
    Err("WebView2 CDP 클릭은 Windows에서만 지원됩니다.".into())
}

#[tauri::command]
pub async fn youtube_skip_cmd(app: AppHandle, tab_id: String) -> Result<String, String> {
    {
        let state = app.state::<BrowserEngineState>();
        let visible = state.visible_tab_id.lock().map_err(|e| e.to_string())?;
        if visible.as_deref() != Some(tab_id.as_str()) {
            return Ok("inactive".into());
        }
    }
    let Some(wv) = app.get_webview(&webview_label(&tab_id)) else {
        return Ok("inactive".into());
    };
    let url = wv.url().map_err(|e| e.to_string())?;
    if url.scheme() != "https" || !matches!(url.host_str(), Some("www.youtube.com" | "youtube.com")) {
        return Ok("outside".into());
    }
    let (tx, mut rx) = tauri::async_runtime::channel(1);
    wv.eval_with_callback(include_str!("youtube_skip.js"), move |json| {
        let probe = serde_json::from_str::<YoutubeSkipProbe>(&json).unwrap_or(YoutubeSkipProbe {
            status: "error".into(),
            x: None,
            y: None,
        });
        let _ = tx.try_send(probe);
    })
    .map_err(|e| e.to_string())?;

    let probe = rx.recv().await.unwrap_or(YoutubeSkipProbe {
        status: "error".into(),
        x: None,
        y: None,
    });

    if let (Some(x), Some(y)) = (probe.x, probe.y) {
        if x.is_finite() && y.is_finite() {
            if dispatch_cdp_click(&wv, x, y).await.is_err() {
                return Ok("error".into());
            }
        }
    }

    Ok(probe.status)
}

pub fn eval_tab_action(app: &AppHandle, tab_id: &str, action: &str) -> Result<(), String> {
    let label = webview_label(tab_id);
    let wv = app
        .get_webview(&label)
        .ok_or_else(|| "활성 웹뷰가 없습니다.".to_string())?;
    let script = match action {
        "back" => "window.history.back();",
        "forward" => "window.history.forward();",
        "reload" => "window.location.reload();",
        "print" => "window.print();",
        _ => return Err(format!("지원하지 않는 동작: {action}")),
    };
    wv.eval(script).map_err(|e| e.to_string())
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OpenInFreetubeResult {
    pub status: String,
    pub paused_original: bool,
    pub clean_url: Option<String>,
}

struct LaunchGuard<'a>(&'a AtomicBool);

impl Drop for LaunchGuard<'_> {
    fn drop(&mut self) {
        self.0.store(false, Ordering::SeqCst);
    }
}

pub fn extract_youtube_watch_video_id(raw_url: &str) -> Option<String> {
    let url = Url::parse(raw_url.trim()).ok()?;
    if url.scheme() != "https" {
        return None;
    }
    if !url.username().is_empty() || url.password().is_some() {
        return None;
    }
    if url.port().is_some() {
        return None;
    }
    let host = url.host_str()?.to_ascii_lowercase();
    if !matches!(host.as_str(), "youtube.com" | "www.youtube.com") {
        return None;
    }
    if url.path() != "/watch" {
        return None;
    }

    let mut v_values = url
        .query_pairs()
        .filter(|(k, _)| k == "v")
        .map(|(_, v)| v.into_owned());
    let video_id = v_values.next()?;
    if v_values.next().is_some() {
        return None;
    }
    if video_id.len() != 11
        || !video_id
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
    {
        return None;
    }

    Some(video_id)
}

pub fn build_clean_youtube_watch_url(video_id: &str) -> String {
    format!("https://www.youtube.com/watch?v={video_id}")
}

#[cfg(target_os = "windows")]
fn find_freetube_executable() -> Option<PathBuf> {
    let mut candidates = Vec::new();
    if let Ok(local_app_data) = std::env::var("LOCALAPPDATA") {
        candidates.push(
            PathBuf::from(local_app_data)
                .join("Programs")
                .join("FreeTube")
                .join("FreeTube.exe"),
        );
    }
    if let Ok(program_files) = std::env::var("ProgramFiles") {
        candidates.push(
            PathBuf::from(program_files)
                .join("FreeTube")
                .join("FreeTube.exe"),
        );
    }
    if let Ok(program_files_x86) = std::env::var("ProgramFiles(x86)") {
        candidates.push(
            PathBuf::from(program_files_x86)
                .join("FreeTube")
                .join("FreeTube.exe"),
        );
    }
    candidates.into_iter().find(|p| p.is_file())
}

#[cfg(not(target_os = "windows"))]
fn find_freetube_executable() -> Option<PathBuf> {
    None
}

async fn pause_youtube_video_if_playing(wv: &tauri::Webview) -> bool {
    let (tx, mut rx) = tauri::async_runtime::channel(1);
    let script = r##"(() => {
        if (window !== window.top) return false;
        const v = document.querySelector("#movie_player video, .html5-video-player video, video");
        if (!v || v.paused || v.ended) return false;
        v.pause();
        return true;
    })()"##;
    if wv
        .eval_with_callback(script, move |json| {
            let paused = serde_json::from_str::<bool>(&json).unwrap_or(false);
            let _ = tx.try_send(paused);
        })
        .is_err()
    {
        return false;
    }
    rx.recv().await.unwrap_or(false)
}

#[tauri::command]
pub async fn open_in_freetube_cmd(
    app: AppHandle,
    tab_id: String,
) -> Result<OpenInFreetubeResult, String> {
    {
        let storage = app.state::<StorageState>();
        let store = storage.store.lock().map_err(|e| e.to_string())?;
        if store.settings.shared_pc_mode {
            return Ok(OpenInFreetubeResult {
                status: "shared_pc_disabled".into(),
                paused_original: false,
                clean_url: None,
            });
        }
    }

    let state = app.state::<BrowserEngineState>();
    if state
        .freetube_launch_in_progress
        .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
        .is_err()
    {
        return Ok(OpenInFreetubeResult {
            status: "busy".into(),
            paused_original: false,
            clean_url: None,
        });
    }
    let _guard = LaunchGuard(&state.freetube_launch_in_progress);

    {
        let visible = state.visible_tab_id.lock().map_err(|e| e.to_string())?;
        if visible.as_deref() != Some(tab_id.as_str()) {
            return Ok(OpenInFreetubeResult {
                status: "inactive".into(),
                paused_original: false,
                clean_url: None,
            });
        }
    }

    let Some(wv) = app.get_webview(&webview_label(&tab_id)) else {
        return Ok(OpenInFreetubeResult {
            status: "inactive".into(),
            paused_original: false,
            clean_url: None,
        });
    };

    let current_url = wv.url().map_err(|e| e.to_string())?;
    let Some(video_id) = extract_youtube_watch_video_id(current_url.as_str()) else {
        return Ok(OpenInFreetubeResult {
            status: "invalid_url".into(),
            paused_original: false,
            clean_url: None,
        });
    };

    let clean_url = build_clean_youtube_watch_url(&video_id);

    let Some(exe_path) = find_freetube_executable() else {
        return Ok(OpenInFreetubeResult {
            status: "not_installed".into(),
            paused_original: false,
            clean_url: Some(clean_url),
        });
    };

    if Command::new(&exe_path).arg(&clean_url).spawn().is_err() {
        return Ok(OpenInFreetubeResult {
            status: "failed".into(),
            paused_original: false,
            clean_url: Some(clean_url),
        });
    }

    let still_same_tab = state
        .visible_tab_id
        .lock()
        .map(|v| v.as_deref() == Some(tab_id.as_str()))
        .unwrap_or(false);
    let still_same_video = wv
        .url()
        .ok()
        .and_then(|u| extract_youtube_watch_video_id(u.as_str()))
        .as_deref()
        == Some(video_id.as_str());

    let paused_original = if still_same_tab && still_same_video {
        pause_youtube_video_if_playing(&wv).await
    } else {
        false
    };

    Ok(OpenInFreetubeResult {
        status: "requested".into(),
        paused_original,
        clean_url: Some(clean_url),
    })
}

#[tauri::command]
pub async fn resume_youtube_video_cmd(app: AppHandle, tab_id: String) -> Result<bool, String> {
    {
        let state = app.state::<BrowserEngineState>();
        let visible = state.visible_tab_id.lock().map_err(|e| e.to_string())?;
        if visible.as_deref() != Some(tab_id.as_str()) {
            return Ok(false);
        }
    }
    let Some(wv) = app.get_webview(&webview_label(&tab_id)) else {
        return Ok(false);
    };
    let current_url = wv.url().map_err(|e| e.to_string())?;
    if extract_youtube_watch_video_id(current_url.as_str()).is_none() {
        return Ok(false);
    }
    let (tx, mut rx) = tauri::async_runtime::channel(1);
    let script = r##"(() => {
        if (window !== window.top) return false;
        const v = document.querySelector("#movie_player video, .html5-video-player video, video");
        if (!v) return false;
        const p = v.play();
        if (p && typeof p.catch === "function") p.catch(() => {});
        return true;
    })()"##;
    wv.eval_with_callback(script, move |json| {
        let resumed = serde_json::from_str::<bool>(&json).unwrap_or(false);
        let _ = tx.try_send(resumed);
    })
    .map_err(|e| e.to_string())?;

    Ok(rx.recv().await.unwrap_or(false))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn extracts_valid_youtube_watch_video_id_and_strips_extra_params() {
        assert_eq!(
            extract_youtube_watch_video_id(
                "https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PL123&t=42&si=track"
            ),
            Some("dQw4w9WgXcQ".to_string())
        );
        assert_eq!(
            extract_youtube_watch_video_id("https://youtube.com/watch?v=abcDEF_12-9"),
            Some("abcDEF_12-9".to_string())
        );
        assert_eq!(
            build_clean_youtube_watch_url("dQw4w9WgXcQ"),
            "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
        );
    }

    #[test]
    fn rejects_invalid_or_spoofed_youtube_urls() {
        assert_eq!(
            extract_youtube_watch_video_id("http://www.youtube.com/watch?v=dQw4w9WgXcQ"),
            None
        );
        assert_eq!(
            extract_youtube_watch_video_id("https://www.youtube.com.example.org/watch?v=dQw4w9WgXcQ"),
            None
        );
        assert_eq!(
            extract_youtube_watch_video_id("https://user:pass@www.youtube.com/watch?v=dQw4w9WgXcQ"),
            None
        );
        assert_eq!(
            extract_youtube_watch_video_id("https://www.youtube.com:8443/watch?v=dQw4w9WgXcQ"),
            None
        );
        assert_eq!(
            extract_youtube_watch_video_id("https://www.youtube.com/watch?v=dQw4w9WgXcQ&v=other123456"),
            None
        );
        assert_eq!(
            extract_youtube_watch_video_id("https://www.youtube.com/watch?v=short"),
            None
        );
        assert_eq!(
            extract_youtube_watch_video_id("https://www.youtube.com/shorts/dQw4w9WgXcQ"),
            None
        );
        assert_eq!(
            extract_youtube_watch_video_id("https://www.youtube.com/"),
            None
        );
    }
}
