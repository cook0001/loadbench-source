use std::path::Path;
#[cfg(target_os = "macos")]
use tauri::{Emitter, Manager};

const MAX_OPEN_FILE_BYTES: u64 = 2 * 1024 * 1024;
const ALLOWED_EXTENSIONS: &[&str] = &[
    "loadbench",
    "ldb",
    "wildcat",
    "wcs",
    "vol",
    "qdf",
    "pro",
    "bul",
    "load",
    "json",
];

#[derive(Clone, Debug, PartialEq, Eq, serde::Serialize)]
pub struct OpenedFilePayload {
    pub name: String,
    pub path: String,
    pub content: String,
}

pub struct PendingOpenFile(pub std::sync::Mutex<Option<OpenedFilePayload>>);

pub fn is_allowed_open_path(path: &Path) -> bool {
    path.extension()
        .and_then(|ext| ext.to_str())
        .map(|ext| {
            let lower = ext.to_ascii_lowercase();
            ALLOWED_EXTENSIONS.contains(&lower.as_str())
        })
        .unwrap_or(false)
}

pub fn read_safe_open_file(path: &Path) -> Option<OpenedFilePayload> {
    if !path.is_file() || !is_allowed_open_path(path) {
        return None;
    }
    let metadata = std::fs::metadata(path).ok()?;
    if metadata.len() > MAX_OPEN_FILE_BYTES {
        return None;
    }
    let content = std::fs::read_to_string(path).ok()?;
    let name = path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("recipe.loadbench")
        .to_string();
    Some(OpenedFilePayload {
        name,
        path: path.to_string_lossy().to_string(),
        content,
    })
}

#[tauri::command]
fn get_pending_open_file(state: tauri::State<'_, PendingOpenFile>) -> Option<OpenedFilePayload> {
    let mut lock = state.0.lock().ok()?;
    lock.take()
}

pub fn run() {
    let initial_file = std::env::args().nth(1).and_then(|arg| {
        if arg.starts_with('-') {
            return None;
        }
        read_safe_open_file(Path::new(&arg))
    });

    let pending_state = PendingOpenFile(std::sync::Mutex::new(initial_file));

    let app = tauri::Builder::default()
        .manage(pending_state)
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .invoke_handler(tauri::generate_handler![get_pending_open_file])
        .build(tauri::generate_context!())
        .expect("error while building LoadBench");

    app.run(|_app_handle, _event| {
        #[cfg(target_os = "macos")]
        if let tauri::RunEvent::Opened { urls } = _event {
            for url in urls {
                if let Ok(file_path) = url.to_file_path() {
                    if let Some(payload) = read_safe_open_file(&file_path) {
                        if let Some(state) = _app_handle.try_state::<PendingOpenFile>() {
                            if let Ok(mut lock) = state.0.lock() {
                                *lock = Some(payload.clone());
                            }
                        }
                        let _ = _app_handle.emit("loadbench://open-file", &payload);
                    }
                }
            }
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    #[test]
    fn rejects_disallowed_extensions() {
        assert!(!is_allowed_open_path(Path::new("/tmp/secret.env")));
        assert!(!is_allowed_open_path(Path::new("/tmp/binary.exe")));
        assert!(!is_allowed_open_path(Path::new("/tmp/noext")));
        assert!(is_allowed_open_path(Path::new("/tmp/load.loadbench")));
        assert!(is_allowed_open_path(Path::new("/tmp/LOAD.LDB")));
        assert!(is_allowed_open_path(Path::new("/tmp/chamber.wildcat")));
        assert!(is_allowed_open_path(Path::new("/tmp/legacy.vol")));
    }

    #[test]
    fn reads_valid_file_and_rejects_oversized_file() {
        let dir = std::env::temp_dir();
        let valid_path = dir.join("loadbench_test_valid.loadbench");
        let oversize_path = dir.join("loadbench_test_oversize.loadbench");

        {
            let mut f = std::fs::File::create(&valid_path).expect("create valid test file");
            f.write_all(b"{\"format\":\"loadbench_recipe\"}")
                .expect("write valid test file");
        }
        let loaded = read_safe_open_file(&valid_path).expect("should read valid recipe file");
        assert_eq!(loaded.name, "loadbench_test_valid.loadbench");
        assert!(loaded.content.contains("loadbench_recipe"));

        {
            let mut f = std::fs::File::create(&oversize_path).expect("create oversize test file");
            let big = vec![b'a'; (MAX_OPEN_FILE_BYTES as usize) + 16];
            f.write_all(&big).expect("write oversize file");
        }
        assert!(read_safe_open_file(&oversize_path).is_none());

        let _ = std::fs::remove_file(&valid_path);
        let _ = std::fs::remove_file(&oversize_path);
    }
}
