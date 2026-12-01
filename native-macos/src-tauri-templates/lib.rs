// Complete, drop-in replacement for `src-tauri/src/lib.rs`
// Generated for VeloAnalytics macOS desktop app with Siri integration and zero-Origin local AI streaming.

use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::io::Write;
use std::process::{Command, Stdio};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Condvar, Mutex};
use std::time::Duration;
use tauri::ipc::Channel;
use tauri::Emitter;
use tauri_plugin_http::reqwest;

#[allow(non_snake_case)]
#[derive(Debug, Serialize, Deserialize)]
struct VeloRideSnapshot {
    date: String,
    name: String,
    distanceKm: f64,
    durationMinutes: i32,
    xPower: Option<i32>,
    relativeIntensity: Option<f64>,
    avgPower: Option<i32>,
    avgHeartRate: Option<i32>,
    bikeScore: i32,
    workKilojoules: Option<i32>,
}

#[allow(non_snake_case)]
#[derive(Debug, Serialize, Deserialize)]
struct VeloTrainingBlock {
    totalRides: i32,
    totalKm: f64,
    totalHours: f64,
    totalBikeScore: i32,
}

#[allow(non_snake_case)]
#[derive(Debug, Serialize, Deserialize)]
struct AppleSiriSnapshot {
    timestamp: String,
    readinessScore: i32,
    readinessStatus: String,
    readinessModel: String,
    veloReadinessScore: Option<i32>,
    veloReadinessStatus: Option<String>,
    isVeloReadinessEnabled: Option<bool>,
    activeScoreType: Option<String>,
    stressBalance: i32,
    shortTermStress: i32,
    longTermStress: i32,
    sleepScore: Option<i32>,
    sleepDurationHours: Option<f64>,
    hrvOvernight: Option<f64>,
    latestRide: Option<VeloRideSnapshot>,
    trainingBlock7Days: Option<VeloTrainingBlock>,
    trainingBlock28Days: Option<VeloTrainingBlock>,
}

struct LocalAiStreamState {
    cancellations: Arc<Mutex<HashMap<String, Arc<AtomicBool>>>>,
}

#[derive(Default)]
struct NativeSpeechState {
    next_id: AtomicU64,
    active: Mutex<Option<ActiveNativeSpeech>>,
}

struct ActiveNativeSpeech {
    id: u64,
    cancel: Arc<AtomicBool>,
    done: Arc<(Mutex<bool>, Condvar)>,
}

#[allow(non_snake_case)]
#[derive(Debug, Clone, Serialize)]
struct NativeVoiceInfo {
    name: String,
    lang: String,
    isEnhanced: bool,
}

struct StreamCleanupGuard {
    cancellations: Arc<Mutex<HashMap<String, Arc<AtomicBool>>>>,
    request_id: String,
}

impl Drop for StreamCleanupGuard {
    fn drop(&mut self) {
        if let Ok(mut map) = self.cancellations.lock() {
            map.remove(&self.request_id);
        }
    }
}

#[derive(Clone, Serialize)]
#[serde(tag = "event", content = "data", rename_all = "camelCase")]
enum LocalAiStreamEvent {
    Meta {
        status: u16,
        #[serde(rename = "contentType")]
        content_type: String,
    },
    Chunk(Vec<u8>),
}

#[tauri::command]
fn sync_siri_snapshot(snapshot: AppleSiriSnapshot) -> Result<bool, String> {
    #[cfg(target_os = "macos")]
    {
        if let Some(data_dir) = dirs_next::data_dir() {
            for bundle_id in &["com.bruce.veloanalytics", "com.veloanalytics.app"] {
                let dir = data_dir.join(bundle_id);
                let _ = fs::create_dir_all(&dir);
                let file_path = dir.join("siri_snapshot.json");
                if let Ok(json) = serde_json::to_string_pretty(&snapshot) {
                    let _ = fs::write(file_path, json);
                }
            }
            return Ok(true);
        }
    }
    Ok(false)
}

#[tauri::command]
fn cancel_local_ai_stream(
    request_id: String,
    state: tauri::State<'_, LocalAiStreamState>,
) -> Result<(), String> {
    if let Ok(map) = state.cancellations.lock() {
        if let Some(flag) = map.get(&request_id) {
            flag.store(true, Ordering::Relaxed);
        }
    }
    Ok(())
}

/// Executes an HTTP POST directly via reqwest (without Origin, Referer, or Sec-Fetch-* headers)
/// strictly to loopback addresses (`127.0.0.1`, `localhost`, `[::1]`) and streams chunks over a Tauri Channel.
#[tauri::command]
async fn local_ai_chat_stream(
    request_id: String,
    url: String,
    body: String,
    api_key: Option<String>,
    on_event: Channel<LocalAiStreamEvent>,
    state: tauri::State<'_, LocalAiStreamState>,
) -> Result<(), String> {
    let parsed = reqwest::Url::parse(&url).map_err(|e| format!("Invalid local AI URL: {}", e))?;

    if parsed.scheme() != "http" && parsed.scheme() != "https" {
        return Err("Local AI loopback stream only supports http:// or https:// URLs.".to_string());
    }

    let host = parsed.host_str().unwrap_or("");
    if host != "127.0.0.1" && host != "localhost" && host != "[::1]" {
        return Err(
            "Local AI loopback stream is restricted to 127.0.0.1, localhost, or [::1].".to_string(),
        );
    }

    let cancel_flag = Arc::new(AtomicBool::new(false));
    {
        let mut map = state
            .cancellations
            .lock()
            .map_err(|_| "Failed to lock local AI stream state.".to_string())?;
        map.insert(request_id.clone(), cancel_flag.clone());
    }
    let _cleanup = StreamCleanupGuard {
        cancellations: state.cancellations.clone(),
        request_id,
    };

    let client = reqwest::Client::builder()
        .no_proxy()
        .build()
        .map_err(|e| format!("Failed to initialize local HTTP client: {}", e))?;

    let mut req = client
        .post(parsed)
        .header("Content-Type", "application/json")
        .header("Accept", "text/event-stream, application/json")
        .body(body);

    if let Some(key) = api_key {
        let trimmed = key.trim();
        if !trimmed.is_empty() {
            req = req.bearer_auth(trimmed);
        }
    }

    let mut response = req.send().await.map_err(|e| format!("{}", e))?;

    if cancel_flag.load(Ordering::Relaxed) {
        return Err("Request cancelled".to_string());
    }

    let status = response.status().as_u16();
    let content_type = response
        .headers()
        .get(reqwest::header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .unwrap_or("")
        .to_string();

    on_event
        .send(LocalAiStreamEvent::Meta {
            status,
            content_type,
        })
        .map_err(|e| format!("Failed to send stream metadata: {}", e))?;

    while let Some(chunk) = response.chunk().await.map_err(|e| format!("{}", e))? {
        if cancel_flag.load(Ordering::Relaxed) {
            return Err("Request cancelled".to_string());
        }
        if !chunk.is_empty() {
            on_event
                .send(LocalAiStreamEvent::Chunk(chunk.to_vec()))
                .map_err(|e| format!("Failed to send stream chunk: {}", e))?;
        }
    }

    Ok(())
}

#[cfg(target_os = "macos")]
fn stop_active_native_speech(state: &NativeSpeechState) {
    let prev = {
        let mut guard = match state.active.lock() {
            Ok(g) => g,
            Err(_) => return,
        };
        guard.take()
    };
    if let Some(active) = prev {
        active.cancel.store(true, Ordering::SeqCst);
        let (lock, cvar) = &*active.done;
        if let Ok(done_guard) = lock.lock() {
            if !*done_guard {
                let _ = cvar.wait_timeout(done_guard, Duration::from_millis(450));
            }
        }
    }
}

#[tauri::command]
fn list_native_voices() -> Result<Vec<NativeVoiceInfo>, String> {
    #[cfg(target_os = "macos")]
    {
        let output = Command::new("/usr/bin/say")
            .arg("-v")
            .arg("?")
            .output()
            .map_err(|e| format!("Failed to list macOS voices: {}", e))?;

        if !output.status.success() {
            return Ok(Vec::new());
        }

        let stdout = String::from_utf8_lossy(&output.stdout);
        let mut voices = Vec::new();
        for line in stdout.lines() {
            let trimmed = line.trim();
            if trimmed.is_empty() {
                continue;
            }
            let before_comment = trimmed.split('#').next().unwrap_or(trimmed).trim_end();
            let mut parts = before_comment.rsplitn(2, char::is_whitespace);
            let lang_raw = parts.next().unwrap_or("").trim();
            let name_raw = parts.next().unwrap_or("").trim();
            if name_raw.is_empty() || lang_raw.is_empty() {
                continue;
            }
            let lower = name_raw.to_lowercase();
            let is_enhanced = lower.contains("premium")
                || lower.contains("enhanced")
                || lower.contains("natural")
                || lower.contains("siri");
            voices.push(NativeVoiceInfo {
                name: name_raw.to_string(),
                lang: lang_raw.replace('_', "-"),
                isEnhanced: is_enhanced,
            });
        }
        return Ok(voices);
    }

    #[cfg(not(target_os = "macos"))]
    {
        Ok(Vec::new())
    }
}

#[tauri::command]
fn stop_native_speech(state: tauri::State<'_, NativeSpeechState>) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        stop_active_native_speech(&state);
    }
    let _ = &state;
    Ok(())
}

#[tauri::command]
fn speak_native_speech(
    text: String,
    voice: Option<String>,
    rate: Option<f64>,
    app: tauri::AppHandle,
    state: tauri::State<'_, NativeSpeechState>,
) -> Result<u64, String> {
    #[cfg(target_os = "macos")]
    {
        let clean = text.trim().to_string();
        if clean.is_empty() {
            return Err("Empty speech text".to_string());
        }

        stop_active_native_speech(&state);

        let speech_id = state.next_id.fetch_add(1, Ordering::SeqCst) + 1;
        let cancel = Arc::new(AtomicBool::new(false));
        let done = Arc::new((Mutex::new(false), Condvar::new()));

        let mut cmd = Command::new("/usr/bin/say");
        if let Some(ref v) = voice {
            let trimmed_voice = v.trim();
            if !trimmed_voice.is_empty() {
                cmd.arg("-v").arg(trimmed_voice);
            }
        }
        if let Some(r) = rate {
            if r.is_finite() && (r - 1.0).abs() > 0.03 {
                let clamped = r.clamp(0.6, 1.8);
                let wpm = (175.0 * clamped).round() as i32;
                cmd.arg("-r").arg(wpm.to_string());
            }
        }
        cmd.arg("-f").arg("-");
        cmd.stdin(Stdio::piped())
            .stdout(Stdio::null())
            .stderr(Stdio::null());

        let mut child = cmd
            .spawn()
            .map_err(|e| format!("Failed to start macOS speech: {}", e))?;

        if let Some(mut stdin) = child.stdin.take() {
            let _ = stdin.write_all(clean.as_bytes());
        }

        {
            let mut guard = state
                .active
                .lock()
                .map_err(|_| "Failed to lock native speech state".to_string())?;
            *guard = Some(ActiveNativeSpeech {
                id: speech_id,
                cancel: cancel.clone(),
                done: done.clone(),
            });
        }

        std::thread::spawn(move || {
            loop {
                if cancel.load(Ordering::SeqCst) {
                    let _ = child.kill();
                    let _ = child.wait();
                    break;
                }
                match child.try_wait() {
                    Ok(Some(_)) => break,
                    Ok(None) => std::thread::sleep(Duration::from_millis(35)),
                    Err(_) => break,
                }
            }

            {
                let (lock, cvar) = &*done;
                if let Ok(mut d) = lock.lock() {
                    *d = true;
                    cvar.notify_all();
                }
            }

            if !cancel.load(Ordering::SeqCst) {
                let _ = app.emit("native-speech-ended", speech_id);
            }
        });

        return Ok(speech_id);
    }

    #[cfg(not(target_os = "macos"))]
    {
        let _ = (text, voice, rate, app, state);
        Err("Native macOS speech is only available on macOS".to_string())
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(LocalAiStreamState {
            cancellations: Arc::new(Mutex::new(HashMap::new())),
        })
        .manage(NativeSpeechState::default())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_http::init())
        .invoke_handler(tauri::generate_handler![
            sync_siri_snapshot,
            local_ai_chat_stream,
            cancel_local_ai_stream,
            list_native_voices,
            speak_native_speech,
            stop_native_speech
        ])
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
