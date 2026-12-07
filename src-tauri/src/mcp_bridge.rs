use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::{HashMap, HashSet};
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Condvar, Mutex};
use std::time::{Duration, Instant};
#[cfg(unix)]
use std::{fs, thread};
use tauri::{AppHandle, Emitter, EventTarget, Manager, WebviewWindow};
use uuid::Uuid;

#[cfg(unix)]
use crate::mcp_app_data::mcp_socket_path;
use crate::mcp_tool_names::{
    mcp_tool_rejects_window_argument, MCP_WINDOW_TARGET_TOOL_NAMES, OPEN_NEW_WINDOW_TOOL_NAME,
    OPEN_WINDOWS_TOOL_NAME, SCREEN_READ_TOOLS_WITH_WINDOW,
};
use crate::open_new_window_diagnostic::{
    created_label_from_mcp_success_body, try_append_open_new_window_diagnostic,
    OpenNewWindowDiagnosticInput, ORIGIN_BRIDGE, PHASE_BRIDGE_COMPLETE, PHASE_BRIDGE_EMIT,
    PHASE_BRIDGE_EMIT_FAILED, PHASE_BRIDGE_EMIT_RETRY, PHASE_BRIDGE_RECEIVE, PHASE_BRIDGE_TIMEOUT,
};
use crate::window_session::{
    build_mcp_open_windows_list, read_open_windows,
    resolve_mcp_screen_window_label_with_override, McpWindowOverrideError,
    WindowSessionState,
};

#[cfg(windows)]
#[path = "mcp_bridge_windows.rs"]
mod mcp_bridge_windows;

pub(crate) const BRIDGE_VERSION: u32 = 1;
/// Windows の名前付きパイプが使用中のとき、クライアントが接続を試し直す上限。
#[cfg(windows)]
pub(crate) const MCP_PIPE_CONNECT_TIMEOUT: Duration = Duration::from_secs(5);
/// 送り先 webview の受け口の準備と、`mcp_reply` の応答を、それぞれ待つ上限。
const RESPONSE_TIMEOUT: Duration = Duration::from_secs(15);

const MSG_NO_GUI: &str = "スケジュールのウィンドウが開いていないので、渡せません。";
const MSG_NO_WINDOW: &str = "前面のウィンドウが開いていないので、渡せません。";
const MSG_STALE: &str = "前面のウィンドウが応答しなかったので、渡せません。";
const MSG_SPECIFIED_NO_WINDOW: &str = "指定したウィンドウが開いていないので、渡せません。";
const MSG_SPECIFIED_STALE: &str = "指定したウィンドウが応答しなかったので、渡せません。";

#[derive(Debug)]
pub enum McpBridgeError {
    NoGui,
    NoWindow,
    Stale,
    SpecifiedNoWindow,
    SpecifiedStale,
    Io(()),
}

impl McpBridgeError {
    pub fn user_message(&self) -> String {
        match self {
            McpBridgeError::NoGui => MSG_NO_GUI.to_string(),
            McpBridgeError::NoWindow => MSG_NO_WINDOW.to_string(),
            McpBridgeError::Stale => MSG_STALE.to_string(),
            McpBridgeError::SpecifiedNoWindow => MSG_SPECIFIED_NO_WINDOW.to_string(),
            McpBridgeError::SpecifiedStale => MSG_SPECIFIED_STALE.to_string(),
            McpBridgeError::Io(_) => MSG_NO_GUI.to_string(),
        }
    }
}

#[derive(Serialize, Deserialize)]
pub(crate) struct BridgeRequest {
    pub v: u32,
    pub id: String,
    pub tool: String,
    pub arguments: Value,
}

#[derive(Clone, Serialize, Deserialize)]
pub(crate) struct BridgeResponse {
    pub v: u32,
    pub id: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub body: Option<Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

struct PendingReply {
    window_label: String,
    generation: u64,
    notify: Arc<(Mutex<bool>, Condvar)>,
    result: Arc<Mutex<Option<BridgeResponse>>>,
}

pub struct McpBridgeState {
    app_data: PathBuf,
    generations: Mutex<HashMap<String, u64>>,
    pending: Mutex<HashMap<String, PendingReply>>,
    /// `mcp-screen-request` の listen を登録し終えた webview のラベル。
    listener_ready: Mutex<HashSet<String>>,
    listener_ready_changed: Condvar,
}

impl McpBridgeState {
    pub fn new(app_data: PathBuf) -> Self {
        Self {
            app_data,
            generations: Mutex::new(HashMap::new()),
            pending: Mutex::new(HashMap::new()),
            listener_ready: Mutex::new(HashSet::new()),
            listener_ready_changed: Condvar::new(),
        }
    }

    pub fn mark_listener_ready(&self, label: &str) {
        let mut ready = self.listener_ready.lock().expect("mcp listener ready");
        ready.insert(label.to_string());
        self.listener_ready_changed.notify_all();
    }

    pub fn forget_listener(&self, label: &str) {
        eprintln!(
            "[mcp-harness] h605_listener_forget: label={label} reason=destroyed ts_ms={}",
            crate::harness_diag_log::ts_ms()
        );
        let mut ready = self.listener_ready.lock().expect("mcp listener ready");
        ready.remove(label);
    }

    /// 受け口の登録を `timeout` まで待つ。登録済みなら即座に true。
    pub fn wait_listener_ready(&self, label: &str, timeout: Duration) -> bool {
        let deadline = Instant::now() + timeout;
        let mut ready = self.listener_ready.lock().expect("mcp listener ready");
        loop {
            if ready.contains(label) {
                return true;
            }
            let now = Instant::now();
            if now >= deadline {
                return false;
            }
            ready = self
                .listener_ready_changed
                .wait_timeout(ready, deadline - now)
                .expect("mcp listener ready wait")
                .0;
        }
    }

    pub fn bump_generation(&self, label: &str) {
        let mut gens = self.generations.lock().expect("mcp generations");
        let next = gens.get(label).copied().unwrap_or(0) + 1;
        gens.insert(label.to_string(), next);
        let mut pending = self.pending.lock().expect("mcp pending");
        let ids: Vec<String> = pending
            .iter()
            .filter(|(_, entry)| entry.window_label == label)
            .map(|(id, _)| id.clone())
            .collect();
        for id in ids {
            if let Some(entry) = pending.remove(&id) {
                {
                    let mut slot = entry.result.lock().expect("mcp result");
                    *slot = Some(BridgeResponse {
                        v: BRIDGE_VERSION,
                        id: id.clone(),
                        body: None,
                        error: Some("stale".to_string()),
                    });
                }
                let (lock, cvar) = &*entry.notify;
                let mut done = lock.lock().expect("mcp notify");
                *done = true;
                cvar.notify_one();
            }
        }
    }

    pub fn generation_for(&self, label: &str) -> u64 {
        self.generations
            .lock()
            .expect("mcp generations")
            .get(label)
            .copied()
            .unwrap_or(0)
    }
}

pub fn start_mcp_bridge_server(
    app: AppHandle,
    state: Arc<McpBridgeState>,
) -> Result<(), String> {
    #[cfg(unix)]
    {
        start_mcp_bridge_server_unix(app, state)
    }
    #[cfg(windows)]
    {
        mcp_bridge_windows::start_mcp_bridge_server(app, state)
    }
    #[cfg(not(any(unix, windows)))]
    {
        let _ = (app, state);
        Err("この OS では MCP のローカル連携は未対応です。".to_string())
    }
}

#[cfg(unix)]
fn start_mcp_bridge_server_unix(
    app: AppHandle,
    state: Arc<McpBridgeState>,
) -> Result<(), String> {
    let socket_path = mcp_socket_path(&state.app_data);
    if socket_path.exists() && can_connect_to_unix_socket(&socket_path) {
        return Ok(());
    }
    prepare_socket_file(&socket_path)?;
    let listener = bind_unix_listener(&socket_path)?;
    thread::spawn(move || {
        for stream in listener.incoming().flatten() {
            if !peer_is_same_user(&stream) {
                continue;
            }
            let app = app.clone();
            let state = Arc::clone(&state);
            thread::spawn(move || {
                let mut stream = stream;
                let _ = handle_bridge_connection_io(&app, &state, &mut stream);
            });
        }
    });
    Ok(())
}

#[cfg(unix)]
fn prepare_socket_file(socket_path: &Path) -> Result<(), String> {
    if !socket_path.exists() {
        return Ok(());
    }
    fs::remove_file(socket_path).map_err(|e| format!("MCP ソケットを消せません: {}", e))?;
    Ok(())
}

#[cfg(unix)]
fn can_connect_to_unix_socket(socket_path: &Path) -> bool {
    use std::os::unix::net::UnixStream;
    UnixStream::connect(socket_path).is_ok()
}

#[cfg(unix)]
fn bind_unix_listener(
    socket_path: &Path,
) -> Result<std::os::unix::net::UnixListener, String> {
    use std::os::unix::net::UnixListener;
    if let Some(parent) = socket_path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("アプリデータを準備できません: {}", e))?;
    }
    let listener = UnixListener::bind(socket_path)
        .map_err(|e| format!("MCP ソケットを開けません: {}", e))?;
    use std::os::unix::fs::PermissionsExt;
    fs::set_permissions(socket_path, fs::Permissions::from_mode(0o600))
        .map_err(|e| format!("MCP ソケットの権限を設定できません: {}", e))?;
    Ok(listener)
}

#[cfg(unix)]
fn peer_is_same_user(stream: &std::os::unix::net::UnixStream) -> bool {
    use std::os::unix::io::AsRawFd;
    let fd = stream.as_raw_fd();
    let cred = peer_credentials(fd);
    cred.map(|(uid, _)| uid == current_uid()).unwrap_or(false)
}

#[cfg(target_os = "linux")]
fn peer_credentials(fd: i32) -> Option<(u32, u32)> {
    use std::mem::MaybeUninit;
    use std::os::raw::c_int;
    const SO_PEERCRED: c_int = 17;
    let mut cred = MaybeUninit::<libc::ucred>::uninit();
    let mut len = std::mem::size_of::<libc::ucred>() as u32;
    let rc = unsafe {
        libc::getsockopt(
            fd,
            libc::SOL_SOCKET,
            SO_PEERCRED,
            cred.as_mut_ptr() as *mut libc::c_void,
            &mut len as *mut u32,
        )
    };
    if rc != 0 {
        return None;
    }
    let cred = unsafe { cred.assume_init() };
    Some((cred.uid, cred.gid))
}

#[cfg(target_os = "macos")]
fn peer_credentials(fd: i32) -> Option<(u32, u32)> {
    let mut uid: u32 = 0;
    let mut gid: u32 = 0;
    let rc = unsafe { libc::getpeereid(fd, &mut uid as *mut u32, &mut gid as *mut u32) };
    if rc != 0 {
        return None;
    }
    Some((uid, gid))
}

#[cfg(all(unix, not(any(target_os = "linux", target_os = "macos"))))]
fn peer_credentials(_fd: i32) -> Option<(u32, u32)> {
    None
}

#[cfg(unix)]
fn current_uid() -> u32 {
    unsafe { libc::getuid() as u32 }
}

pub(crate) fn handle_bridge_connection_io<R: Read + Write>(
    app: &AppHandle,
    state: &Arc<McpBridgeState>,
    stream: &mut R,
) -> Result<(), String> {
    let request: BridgeRequest = match read_frame(stream) {
        Ok(value) => value,
        Err(_) => return Ok(()),
    };
    let response = dispatch_tool_request(app, state, request)?;
    write_frame(stream, &response)?;
    Ok(())
}

#[derive(PartialEq, Eq)]
enum WindowArgument {
    Absent,
    Label(String),
    Invalid,
}

fn window_argument_from_tool(tool: &str, arguments: &Value) -> WindowArgument {
    if mcp_tool_rejects_window_argument(tool).is_some() {
        return WindowArgument::Absent;
    }
    if !SCREEN_READ_TOOLS_WITH_WINDOW.contains(&tool)
        && !MCP_WINDOW_TARGET_TOOL_NAMES.contains(&tool)
    {
        return WindowArgument::Absent;
    }
    match arguments.get("window") {
        None => WindowArgument::Absent,
        Some(value) => match value.as_str() {
            Some(label) if !label.is_empty() => WindowArgument::Label(label.to_string()),
            _ => WindowArgument::Invalid,
        },
    }
}

fn webview_arguments_for_read_tool(arguments: Value) -> Value {
    match arguments {
        Value::Object(mut map) => {
            map.remove("window");
            if map.is_empty() {
                json!({})
            } else {
                Value::Object(map)
            }
        }
        _ => json!({}),
    }
}

fn arguments_contain_window_key(arguments: &Value) -> bool {
    arguments
        .as_object()
        .is_some_and(|map| map.contains_key("window"))
}

fn bridge_tool_error_response(id: String, text: &str) -> BridgeResponse {
    BridgeResponse {
        v: BRIDGE_VERSION,
        id,
        body: Some(json!({
            "content": [{ "type": "text", "text": text }],
            "isError": true,
        })),
        error: None,
    }
}

enum EmitWaitOutcome {
    Ok(BridgeResponse),
    EmitFailed,
    TimedOut,
}

fn log_open_new_window_bridge(
    app_data: &Path,
    request: &BridgeRequest,
    handler_label: &str,
    phase: &str,
    window_label: Option<String>,
    sequence: Option<u8>,
) {
    if request.tool != OPEN_NEW_WINDOW_TOOL_NAME {
        return;
    }
    try_append_open_new_window_diagnostic(
        app_data,
        &OpenNewWindowDiagnosticInput {
            request_id: request.id.clone(),
            phase: phase.to_string(),
            origin: ORIGIN_BRIDGE.to_string(),
            window_label,
            handler_label: Some(handler_label.to_string()),
            sequence,
        },
    );
}

fn emit_mcp_screen_request(app: &AppHandle, label: &str, payload: Value) -> bool {
    #[cfg(unix)]
    {
        use std::sync::mpsc;
        let app_for_emit = app.clone();
        let label = label.to_string();
        let label_for_log = label.clone();
        let (tx, rx) = mpsc::channel();
        let send_ok = app
            .run_on_main_thread(move || {
                let webview_present = app_for_emit.get_webview_window(&label).is_some();
                let ok = app_for_emit.get_webview_window(&label).is_some_and(|window| {
                    window
                        .emit_to(
                            EventTarget::webview_window(label),
                            "mcp-screen-request",
                            payload,
                        )
                        .is_ok()
                });
                let _ = tx.send((webview_present, ok));
            })
            .is_ok();
        if !send_ok {
            eprintln!(
                "[mcp-harness] h605_bridge_emit: label={label_for_log} run_on_main_thread=false"
            );
            return false;
        }
        let (webview_present, emit_ok) = rx.recv().unwrap_or((false, false));
        eprintln!(
            "[mcp-harness] h605_bridge_emit: label={label_for_log} webview_present={webview_present} emit_ok={emit_ok}"
        );
        emit_ok
    }
    #[cfg(windows)]
    {
        let webview_present = app.get_webview_window(label).is_some();
        let emit_ok = app.get_webview_window(label).is_some_and(|window| {
            window
                .emit_to(
                    EventTarget::webview_window(label.to_string()),
                    "mcp-screen-request",
                    payload,
                )
                .is_ok()
        });
        eprintln!(
            "[mcp-harness] h605_bridge_emit: label={label} webview_present={webview_present} emit_ok={emit_ok}"
        );
        emit_ok
    }
    #[cfg(not(any(unix, windows)))]
    {
        let _ = (app, label, payload);
        false
    }
}

fn emit_and_wait_for_screen_tool(
    window: &WebviewWindow,
    label: &str,
    request: &BridgeRequest,
    state: &Arc<McpBridgeState>,
    sequence: u8,
) -> EmitWaitOutcome {
    let generation = state.generation_for(label);
    let notify = Arc::new((Mutex::new(false), Condvar::new()));
    let result_slot = Arc::new(Mutex::new(None));
    {
        let mut pending = state.pending.lock().expect("mcp pending");
        pending.insert(
            request.id.clone(),
            PendingReply {
                window_label: label.to_string(),
                generation,
                notify: notify.clone(),
                result: result_slot.clone(),
            },
        );
    }
    let webview_arguments = if SCREEN_READ_TOOLS_WITH_WINDOW
        .iter()
        .any(|name| *name == request.tool)
    {
        webview_arguments_for_read_tool(request.arguments.clone())
    } else {
        request.arguments.clone()
    };
    let payload = json!({
        "id": request.id,
        "generation": generation,
        "tool": request.tool,
        "arguments": webview_arguments,
    });
    let request_id = request.id.clone();
    let request_tool = request.tool.clone();
    eprintln!(
        "[mcp-harness] h605_bridge_wait_begin: id={request_id} tool={request_tool} label={label} generation={generation} sequence={sequence} timeout_s={}",
        RESPONSE_TIMEOUT.as_secs()
    );
    let listener_wait_started = Instant::now();
    let listener_ready = state.wait_listener_ready(label, RESPONSE_TIMEOUT);
    eprintln!(
        "[mcp-harness] h605_bridge_listener_wait: id={request_id} label={label} ready={listener_ready} elapsed_ms={}",
        listener_wait_started.elapsed().as_millis()
    );
    if !listener_ready {
        state.pending.lock().expect("mcp pending").remove(&request.id);
        let listener_ready_labels: Vec<String> = state
            .listener_ready
            .lock()
            .expect("mcp listener ready")
            .iter()
            .cloned()
            .collect();
        let webview_present = window.app_handle().get_webview_window(label).is_some();
        eprintln!(
            "[mcp-harness] h605_bridge_wait_timeout: id={request_id} tool={request_tool} label={label} generation={generation} sequence={sequence} reason=listener_not_ready webview_present={webview_present} listener_ready_labels={listener_ready_labels:?}"
        );
        return EmitWaitOutcome::TimedOut;
    }
    let app = window.app_handle();
    if !emit_mcp_screen_request(app, label, payload) {
        log_open_new_window_bridge(
            &state.app_data,
            request,
            label,
            PHASE_BRIDGE_EMIT_FAILED,
            None,
            Some(sequence),
        );
        state.pending.lock().expect("mcp pending").remove(&request.id);
        return EmitWaitOutcome::EmitFailed;
    }
    log_open_new_window_bridge(
        &state.app_data,
        request,
        label,
        PHASE_BRIDGE_EMIT,
        None,
        Some(sequence),
    );
    let (lock, cvar) = &*notify;
    let mut done = lock.lock().expect("mcp notify");
    let deadline = Instant::now() + RESPONSE_TIMEOUT;
    while !*done {
        let wait = cvar
            .wait_timeout(done, RESPONSE_TIMEOUT)
            .expect("mcp wait");
        done = wait.0;
        if *done {
            break;
        }
        if Instant::now() >= deadline {
            break;
        }
    }
    let stored = result_slot.lock().expect("mcp result").clone();
    if let Some(response) = stored {
        eprintln!(
            "[mcp-harness] h605_bridge_wait_ok: id={request_id} tool={request_tool} label={label} generation={generation}"
        );
        return EmitWaitOutcome::Ok(response);
    }
    log_open_new_window_bridge(
        &state.app_data,
        request,
        label,
        PHASE_BRIDGE_TIMEOUT,
        None,
        Some(sequence),
    );
    state.pending.lock().expect("mcp pending").remove(&request.id);
    eprintln!(
        "[mcp-harness] h605_bridge_wait_timeout: id={request_id} tool={request_tool} label={label} generation={generation} sequence={sequence}"
    );
    EmitWaitOutcome::TimedOut
}

fn dispatch_tool_request(
    app: &AppHandle,
    state: &Arc<McpBridgeState>,
    request: BridgeRequest,
) -> Result<BridgeResponse, String> {
    let recorded_focused = read_open_windows(&state.app_data)
        .map(|file| file.focused_label)
        .unwrap_or_else(|_| "main".to_string());
    let live_labels: Vec<String> = app.webview_windows().keys().cloned().collect();
    let focus_order = app
        .try_state::<Mutex<WindowSessionState>>()
        .map(|session| session.lock().expect("window session").focus_order.clone())
        .unwrap_or_default();
    let os_focused = app
        .webview_windows()
        .iter()
        .find_map(|(label, webview)| {
            webview
                .is_focused()
                .ok()
                .filter(|focused| *focused)
                .map(|_| label.clone())
        });
    if let Some(message) = mcp_tool_rejects_window_argument(&request.tool) {
        if arguments_contain_window_key(&request.arguments) {
            return Ok(bridge_tool_error_response(request.id, &message));
        }
    }

    let window_override = window_argument_from_tool(&request.tool, &request.arguments);
    if window_override == WindowArgument::Invalid {
        return Ok(BridgeResponse {
            v: BRIDGE_VERSION,
            id: request.id,
            body: None,
            error: Some("specified-no-window".to_string()),
        });
    }
    let window_label = match window_override {
        WindowArgument::Label(label) => Some(label),
        WindowArgument::Absent | WindowArgument::Invalid => None,
    };
    let specified = window_label.is_some();
    let front_label = resolve_mcp_screen_window_label_with_override(
        None,
        &recorded_focused,
        &live_labels,
        &focus_order,
        os_focused.as_deref(),
    )
    .ok()
    .flatten()
    .unwrap_or_else(|| recorded_focused.clone());

    if request.tool == OPEN_WINDOWS_TOOL_NAME {
        let creation_order: Vec<String> = read_open_windows(&state.app_data)
            .map(|file| {
                file.windows
                    .iter()
                    .map(|entry| entry.label.clone())
                    .collect()
            })
            .unwrap_or_default();
        eprintln!(
            "[mcp-harness] h6_open_windows_front: stored_focused={recorded_focused} \
             os_focused={} creation_order={creation_order:?} chosen_front={front_label}",
            os_focused.as_deref().unwrap_or("(none)")
        );
        let list = build_mcp_open_windows_list(
            &read_open_windows(&state.app_data).unwrap_or_else(|_| {
                crate::window_session::OpenWindowsFile {
                    focused_label: recorded_focused.clone(),
                    display_migrated: None,
                    windows: vec![],
                }
            }),
            &live_labels,
            &front_label,
        );
        let text = serde_json::to_string(&list).map_err(|e| e.to_string())?;
        return Ok(BridgeResponse {
            v: BRIDGE_VERSION,
            id: request.id,
            body: Some(json!({
                "content": [{ "type": "text", "text": text }],
                "isError": false,
            })),
            error: None,
        });
    }

    let target_label = match resolve_mcp_screen_window_label_with_override(
        window_label.as_deref(),
        &recorded_focused,
        &live_labels,
        &focus_order,
        os_focused.as_deref(),
    ) {
        Ok(Some(label)) => label,
        Ok(None) => {
            return Ok(BridgeResponse {
                v: BRIDGE_VERSION,
                id: request.id,
                body: None,
                error: Some(if specified {
                    "specified-no-window".to_string()
                } else {
                    "no-window".to_string()
                }),
            });
        }
        Err(McpWindowOverrideError::NotOpen) => {
            return Ok(BridgeResponse {
                v: BRIDGE_VERSION,
                id: request.id,
                body: None,
                error: Some("specified-no-window".to_string()),
            });
        }
    };
    let window = match app.get_webview_window(&target_label) {
        Some(w) => w,
        None => {
            return Ok(BridgeResponse {
                v: BRIDGE_VERSION,
                id: request.id,
                body: None,
                error: Some(if specified {
                    "specified-no-window".to_string()
                } else {
                    "no-window".to_string()
                }),
            });
        }
    };
    let label = window.label().to_string();
    if request.tool == OPEN_NEW_WINDOW_TOOL_NAME {
        log_open_new_window_bridge(
            &state.app_data,
            &request,
            &label,
            PHASE_BRIDGE_RECEIVE,
            None,
            None,
        );
    }
    match emit_and_wait_for_screen_tool(&window, &label, &request, state, 0) {
        EmitWaitOutcome::Ok(response) => {
            if request.tool == OPEN_NEW_WINDOW_TOOL_NAME {
                if let Some(created) = response
                    .body
                    .as_ref()
                    .and_then(|body| {
                        body.get("content")
                            .and_then(|c| c.as_array())
                            .and_then(|arr| arr.first())
                            .and_then(|item| item.get("text"))
                            .and_then(|t| t.as_str())
                    })
                    .and_then(created_label_from_mcp_success_body)
                {
                    log_open_new_window_bridge(
                        &state.app_data,
                        &request,
                        &label,
                        PHASE_BRIDGE_COMPLETE,
                        Some(created),
                        None,
                    );
                } else {
                    log_open_new_window_bridge(
                        &state.app_data,
                        &request,
                        &label,
                        PHASE_BRIDGE_COMPLETE,
                        None,
                        None,
                    );
                }
            }
            return Ok(response);
        }
        EmitWaitOutcome::EmitFailed => {
            std::thread::sleep(Duration::from_millis(250));
            log_open_new_window_bridge(
                &state.app_data,
                &request,
                &label,
                PHASE_BRIDGE_EMIT_RETRY,
                None,
                Some(1),
            );
            if let EmitWaitOutcome::Ok(response) =
                emit_and_wait_for_screen_tool(&window, &label, &request, state, 1)
            {
                if request.tool == OPEN_NEW_WINDOW_TOOL_NAME {
                    if let Some(created) = response
                        .body
                        .as_ref()
                        .and_then(|body| {
                            body.get("content")
                                .and_then(|c| c.as_array())
                                .and_then(|arr| arr.first())
                                .and_then(|item| item.get("text"))
                                .and_then(|t| t.as_str())
                        })
                        .and_then(created_label_from_mcp_success_body)
                    {
                        log_open_new_window_bridge(
                            &state.app_data,
                            &request,
                            &label,
                            PHASE_BRIDGE_COMPLETE,
                            Some(created),
                            Some(1),
                        );
                    } else {
                        log_open_new_window_bridge(
                            &state.app_data,
                            &request,
                            &label,
                            PHASE_BRIDGE_COMPLETE,
                            None,
                            Some(1),
                        );
                    }
                }
                return Ok(response);
            }
        }
        EmitWaitOutcome::TimedOut => {}
    }
    eprintln!(
        "[mcp-harness] h605_bridge_stale: id={} tool={} target_label={label} front_label={front_label} recorded_focused={recorded_focused} os_focused={} live_labels={live_labels:?} specified={specified}",
        request.id,
        request.tool,
        os_focused.as_deref().unwrap_or("(none)")
    );
    Ok(BridgeResponse {
        v: BRIDGE_VERSION,
        id: request.id,
        body: None,
        error: Some(if specified {
            "specified-stale".to_string()
        } else {
            "stale".to_string()
        }),
    })
}

fn take_pending_reply_for_window(
    pending: &mut HashMap<String, PendingReply>,
    id: &str,
    reply_label: &str,
) -> Option<PendingReply> {
    let matches = pending
        .get(id)
        .is_some_and(|entry| entry.window_label == reply_label);
    if matches {
        pending.remove(id)
    } else {
        None
    }
}

/// webview が `mcp-screen-request` の listen を登録し終えたことを知らせる。
#[tauri::command]
pub fn mcp_screen_listener_ready(
    window: WebviewWindow,
    state: tauri::State<'_, Arc<McpBridgeState>>,
) {
    let label = window.label().to_string();
    eprintln!(
        "[mcp-harness] h605_listener_ready: label={label} ts_ms={}",
        crate::harness_diag_log::ts_ms()
    );
    state.mark_listener_ready(&label);
}

#[tauri::command]
pub fn mcp_harness_gui_trace(label: String, phase: String, detail: String) {
    eprintln!("[mcp-harness] h605_gui_{phase}: window={label} {detail}");
}

#[tauri::command]
pub fn mcp_reply(
    id: String,
    generation: u64,
    body: Value,
    invalidate_in_progress: Option<bool>,
    window: WebviewWindow,
    state: tauri::State<'_, Arc<McpBridgeState>>,
) -> Result<(), String> {
    let label = window.label().to_string();
    let live_generation = state.generation_for(&label);
    if live_generation != generation {
        eprintln!(
            "[mcp-harness] h605_bridge_reply_drop: id={id} reply_label={label} reply_generation={generation} live_generation={live_generation} reason=generation_mismatch"
        );
        return Ok(());
    }
    let entry = {
        let mut pending = state.pending.lock().expect("mcp pending");
        take_pending_reply_for_window(&mut pending, &id, &label)
    };
    let mut replied = false;
    if let Some(entry) = entry {
        if entry.generation != generation {
            eprintln!(
                "[mcp-harness] h605_bridge_reply_drop: id={id} reply_label={label} pending_generation={} reply_generation={generation} reason=pending_generation_mismatch",
                entry.generation
            );
            return Ok(());
        }
        let response = BridgeResponse {
            v: BRIDGE_VERSION,
            id: id.clone(),
            body: Some(body),
            error: None,
        };
        {
            let mut slot = entry.result.lock().expect("mcp result");
            *slot = Some(response);
        }
        let (lock, cvar) = &*entry.notify;
        let mut done = lock.lock().expect("mcp notify");
        *done = true;
        cvar.notify_one();
        replied = true;
    } else {
        let pending_label = {
            let pending = state.pending.lock().expect("mcp pending");
            pending
                .get(&id)
                .map(|entry| entry.window_label.clone())
        };
        eprintln!(
            "[mcp-harness] h605_bridge_reply_drop: id={id} reply_label={label} pending_label={} reason=no_pending_match",
            pending_label.as_deref().unwrap_or("(none)")
        );
    }
    if replied {
        eprintln!(
            "[mcp-harness] h605_bridge_reply_ok: id={id} reply_label={label} generation={generation} invalidate_in_progress={:?}",
            invalidate_in_progress
        );
    }
    if replied && invalidate_in_progress == Some(true) {
        state.bump_generation(&label);
        let next = state.generation_for(&label);
        let _ = window.emit("mcp-in-progress-invalidated", next);
    }
    Ok(())
}

pub fn call_tool_via_bridge(tool: &str, arguments: Value) -> Result<Value, McpBridgeError> {
    #[cfg(unix)]
    {
        let app_data = crate::mcp_app_data::app_data_dir_without_tauri()
            .ok_or(McpBridgeError::NoGui)?;
        let socket_path = mcp_socket_path(&app_data);
        use std::os::unix::net::UnixStream;
        let mut stream =
            UnixStream::connect(&socket_path).map_err(|_| McpBridgeError::NoGui)?;
        bridge_exchange(&mut stream, tool, arguments)
    }
    #[cfg(windows)]
    {
        mcp_bridge_windows::call_tool_via_bridge(tool, arguments)
    }
    #[cfg(not(any(unix, windows)))]
    {
        let _ = (tool, arguments);
        Err(McpBridgeError::NoGui)
    }
}

pub(crate) fn bridge_exchange<R: Read + Write>(
    stream: &mut R,
    tool: &str,
    arguments: Value,
) -> Result<Value, McpBridgeError> {
    let request = BridgeRequest {
        v: BRIDGE_VERSION,
        id: Uuid::new_v4().to_string(),
        tool: tool.to_string(),
        arguments,
    };
    if write_frame(stream, &request).is_err() {
        return Err(McpBridgeError::NoGui);
    }
    let response: BridgeResponse = read_frame(stream).map_err(|_| McpBridgeError::Io(()))?;
    if let Some(error) = response.error {
        return Err(map_bridge_error(&error));
    }
    response.body.ok_or(McpBridgeError::Stale)
}

fn map_bridge_error(code: &str) -> McpBridgeError {
    match code {
        "no-window" => McpBridgeError::NoWindow,
        "stale" => McpBridgeError::Stale,
        "specified-no-window" => McpBridgeError::SpecifiedNoWindow,
        "specified-stale" => McpBridgeError::SpecifiedStale,
        _ => McpBridgeError::Stale,
    }
}

pub(crate) fn read_frame<T: for<'de> Deserialize<'de>, R: Read>(reader: &mut R) -> Result<T, String> {
    let mut len_buf = [0u8; 4];
    reader
        .read_exact(&mut len_buf)
        .map_err(|e| format!("read length: {}", e))?;
    let len = u32::from_be_bytes(len_buf) as usize;
    if len > 12 * 1024 * 1024 {
        return Err("frame too large".to_string());
    }
    let mut buf = vec![0u8; len];
    reader
        .read_exact(&mut buf)
        .map_err(|e| format!("read body: {}", e))?;
    serde_json::from_slice(&buf).map_err(|e| format!("parse json: {}", e))
}

pub(crate) fn write_frame<T: Serialize, W: Write>(writer: &mut W, value: &T) -> Result<(), String> {
    let body = serde_json::to_vec(value).map_err(|e| format!("serialize: {}", e))?;
    let len = body.len();
    if len > 12 * 1024 * 1024 {
        return Err("frame too large".to_string());
    }
    let len_buf = (len as u32).to_be_bytes();
    writer
        .write_all(&len_buf)
        .and_then(|_| writer.write_all(&body))
        .map_err(|e| format!("write: {}", e))?;
    Ok(())
}

pub fn cleanup_mcp_socket(app_data: &Path) {
    #[cfg(unix)]
    {
        let path = mcp_socket_path(app_data);
        if path.exists() && !can_connect_to_unix_socket(&path) {
            let _ = fs::remove_file(path);
        }
    }
    #[cfg(not(unix))]
    {
        let _ = app_data;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn bridge_state() -> McpBridgeState {
        McpBridgeState::new(PathBuf::from("unused-app-data"))
    }

    #[test]
    fn listener_ready_returns_at_once_when_label_is_registered() {
        let state = bridge_state();
        state.mark_listener_ready("main");
        let started = Instant::now();
        assert!(state.wait_listener_ready("main", Duration::from_secs(5)));
        assert!(started.elapsed() < Duration::from_secs(1));
    }

    #[test]
    fn listener_ready_for_other_label_does_not_count_and_times_out() {
        let state = bridge_state();
        state.mark_listener_ready("schedule-2");
        let started = Instant::now();
        assert!(!state.wait_listener_ready("main", Duration::from_millis(200)));
        assert!(started.elapsed() >= Duration::from_millis(200));
    }

    #[test]
    fn listener_ready_wakes_when_registered_from_another_thread() {
        let state = Arc::new(bridge_state());
        let writer = Arc::clone(&state);
        let handle = std::thread::spawn(move || {
            std::thread::sleep(Duration::from_millis(100));
            writer.mark_listener_ready("main");
        });
        let started = Instant::now();
        assert!(state.wait_listener_ready("main", Duration::from_secs(10)));
        assert!(started.elapsed() < Duration::from_secs(5));
        handle.join().expect("writer thread");
    }

    #[test]
    fn forgotten_listener_is_not_ready() {
        let state = bridge_state();
        state.mark_listener_ready("main");
        state.forget_listener("main");
        assert!(!state.wait_listener_ready("main", Duration::from_millis(50)));
    }

    fn pending(label: &str) -> PendingReply {
        PendingReply {
            window_label: label.to_string(),
            generation: 0,
            notify: Arc::new((Mutex::new(false), Condvar::new())),
            result: Arc::new(Mutex::new(None)),
        }
    }

    #[test]
    fn reply_from_other_window_keeps_pending() {
        let mut pending_map = HashMap::new();
        pending_map.insert("id".to_string(), pending("schedule-2"));
        assert!(take_pending_reply_for_window(&mut pending_map, "id", "schedule-3").is_none());
        assert!(pending_map.contains_key("id"));
        let taken = take_pending_reply_for_window(&mut pending_map, "id", "schedule-2");
        assert_eq!(
            taken.as_ref().map(|entry| entry.window_label.as_str()),
            Some("schedule-2")
        );
        assert!(!pending_map.contains_key("id"));
    }
}
