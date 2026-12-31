//! Pebble's backend: everything that touches real files lives here.
//! Each command returns a plain-English error string the UI can show as a toast.

use serde::Serialize;
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

type Res<T> = Result<T, String>;

#[derive(Serialize, Clone)]
pub struct Entry {
    name: String,
    path: String,
    dir: bool,
    size: u64,
    /// last change, in ms since 1970
    mtime: f64,
    /// for folders: how many visible things are inside (capped at 999); None if unreadable
    count: Option<u32>,
    /// for search results: how deep below the search root
    depth: u16,
}

#[derive(Serialize)]
pub struct Drive {
    path: String,
    letter: String,
    label: String,
    total: u64,
    free: u64,
}

#[derive(Serialize)]
pub struct Index {
    items: Vec<Entry>,
    truncated: bool,
}

#[derive(Serialize)]
pub struct Moved {
    from: String,
    to: Option<String>,
    error: Option<String>,
}

/* ---------- helpers ---------- */

#[cfg(windows)]
fn hidden(md: &fs::Metadata, name: &str) -> bool {
    use std::os::windows::fs::MetadataExt;
    const HIDDEN: u32 = 0x2;
    const SYSTEM: u32 = 0x4;
    md.file_attributes() & (HIDDEN | SYSTEM) != 0 || name.starts_with('$')
}
#[cfg(not(windows))]
fn hidden(_md: &fs::Metadata, name: &str) -> bool {
    name.starts_with('.')
}

fn mtime_ms(md: &fs::Metadata) -> f64 {
    md.modified()
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_millis() as f64)
        .unwrap_or(0.0)
}

fn count_inside(p: &Path) -> Option<u32> {
    let rd = fs::read_dir(p).ok()?;
    let mut n = 0u32;
    for e in rd.flatten() {
        let name = e.file_name().to_string_lossy().to_string();
        if let Ok(md) = e.metadata() {
            if !hidden(&md, &name) {
                n += 1;
                if n >= 999 {
                    break;
                }
            }
        }
    }
    Some(n)
}

fn entry(path: &Path, md: &fs::Metadata, with_count: bool, depth: u16) -> Entry {
    let dir = md.is_dir();
    Entry {
        name: path
            .file_name()
            .map(|s| s.to_string_lossy().to_string())
            .unwrap_or_else(|| path.to_string_lossy().to_string()),
        path: path.to_string_lossy().to_string(),
        dir,
        size: if dir { 0 } else { md.len() },
        mtime: mtime_ms(md),
        count: if dir && with_count { count_inside(path) } else { None },
        depth,
    }
}

fn friendly(e: &std::io::Error, what: &str) -> String {
    use std::io::ErrorKind::*;
    match e.kind() {
        NotFound => format!("{what} isn't there any more"),
        PermissionDenied => format!("Windows won't let Pebble change {what}"),
        AlreadyExists => format!("Something there is already called {what}"),
        _ if e.raw_os_error() == Some(32) => format!("{what} is open in another app"),
        _ => format!("Couldn't change {what}: {e}"),
    }
}

fn base_name(p: &Path) -> String {
    p.file_name().map(|s| s.to_string_lossy().to_string()).unwrap_or_default()
}

/// "report.pdf" -> "report (2).pdf" until the name is free in `dir`
fn unique_in(dir: &Path, name: &str) -> PathBuf {
    let first = dir.join(name);
    if !first.exists() {
        return first;
    }
    let (stem, ext) = match name.rfind('.') {
        Some(i) if i > 0 => (&name[..i], &name[i..]),
        _ => (name, ""),
    };
    let stem = match stem.rfind(" (") {
        Some(i) if stem.ends_with(')') && stem[i + 2..stem.len() - 1].parse::<u32>().is_ok() => &stem[..i],
        _ => stem,
    };
    (2..)
        .map(|i| dir.join(format!("{stem} ({i}){ext}")))
        .find(|p| !p.exists())
        .unwrap()
}

fn copy_all(from: &Path, to: &Path) -> std::io::Result<()> {
    if from.is_dir() {
        fs::create_dir(to)?;
        for e in fs::read_dir(from)? {
            let e = e?;
            copy_all(&e.path(), &to.join(e.file_name()))?;
        }
        Ok(())
    } else {
        fs::copy(from, to).map(|_| ())
    }
}

/// rename, or copy-then-delete when the target is on another drive
fn move_path(from: &Path, to: &Path) -> std::io::Result<()> {
    match fs::rename(from, to) {
        Ok(()) => Ok(()),
        Err(e) if e.raw_os_error() == Some(17) => {
            copy_all(from, to)?;
            if from.is_dir() { fs::remove_dir_all(from) } else { fs::remove_file(from) }
        }
        Err(e) => Err(e),
    }
}

fn bad_name(name: &str) -> Option<&'static str> {
    if name.trim().is_empty() {
        Some("Give it a name")
    } else if name.chars().any(|c| "\\/:*?\"<>|".contains(c)) {
        Some("Names can't use \\ / : * ? \" < > |")
    } else if name.ends_with('.') || name.ends_with(' ') {
        Some("Names can't end with a dot or space")
    } else {
        None
    }
}

/* ---------- commands ---------- */

#[tauri::command]
async fn list_dir(path: String) -> Res<Vec<Entry>> {
    let p = PathBuf::from(&path);
    let rd = fs::read_dir(&p).map_err(|e| match e.kind() {
        std::io::ErrorKind::PermissionDenied => format!("Windows keeps {} private", base_name(&p).if_empty(&path)),
        _ => format!("Couldn't open {}: {e}", base_name(&p).if_empty(&path)),
    })?;
    let mut out = Vec::new();
    for e in rd.flatten() {
        let name = e.file_name().to_string_lossy().to_string();
        let Ok(md) = e.metadata() else { continue };
        if hidden(&md, &name) {
            continue;
        }
        out.push(entry(&e.path(), &md, true, 0));
    }
    Ok(out)
}

trait IfEmpty {
    fn if_empty(self, other: &str) -> String;
}
impl IfEmpty for String {
    fn if_empty(self, other: &str) -> String {
        if self.is_empty() { other.to_string() } else { self }
    }
}

#[tauri::command]
async fn drives() -> Vec<Drive> {
    let Ok(disks) = sysinfo::Disks::new_with_refreshed_list() else { return Vec::new() };
    let mut out: Vec<Drive> = disks
        .iter()
        .map(|d| {
            let path = d.mount_point().to_string_lossy().to_string();
            Drive {
                letter: path.trim_end_matches('\\').to_string(),
                label: d.name().to_string_lossy().to_string(),
                total: d.total_space(),
                free: d.available_space(),
                path,
            }
        })
        .collect();
    out.sort_by(|a, b| a.path.cmp(&b.path));
    out.dedup_by(|a, b| a.path == b.path);
    out
}

#[tauri::command]
fn places() -> HashMap<String, String> {
    let mut m = HashMap::new();
    let mut put = |k: &str, p: Option<PathBuf>| {
        if let Some(p) = p {
            m.insert(k.to_string(), p.to_string_lossy().to_string());
        }
    };
    put("home", dirs::home_dir());
    put("desktop", dirs::desktop_dir());
    put("documents", dirs::document_dir());
    put("downloads", dirs::download_dir());
    put("pictures", dirs::picture_dir());
    put("music", dirs::audio_dir());
    put("videos", dirs::video_dir());
    put("windows", std::env::var_os("SystemRoot").map(PathBuf::from));
    m
}

/// Everything visible below `roots`, for find-as-you-type. Walks breadth-first so
/// near things come first, and stops at `cap` entries.
#[tauri::command]
async fn index(roots: Vec<String>, cap: usize) -> Index {
    let skip_win = std::env::var_os("SystemRoot").map(PathBuf::from);
    let mut items = Vec::new();
    let mut queue: std::collections::VecDeque<(PathBuf, u16)> =
        roots.iter().map(|r| (PathBuf::from(r), 0u16)).collect();
    let mut truncated = false;
    'walk: while let Some((dir, depth)) = queue.pop_front() {
        let Ok(rd) = fs::read_dir(&dir) else { continue };
        for e in rd.flatten() {
            let name = e.file_name().to_string_lossy().to_string();
            let Ok(md) = e.metadata() else { continue };
            if hidden(&md, &name) || name == "node_modules" {
                continue;
            }
            let p = e.path();
            if md.is_dir() && depth < 12 && Some(&p) != skip_win.as_ref() {
                queue.push_back((p.clone(), depth + 1));
            }
            items.push(entry(&p, &md, false, depth));
            if items.len() >= cap {
                truncated = true;
                break 'walk;
            }
        }
    }
    Index { items, truncated }
}

#[tauri::command]
async fn move_items(items: Vec<String>, dest: String) -> Res<Vec<Moved>> {
    let d = PathBuf::from(&dest);
    if !d.is_dir() {
        return Err("Things can't go here. Open a drive or folder first.".into());
    }
    Ok(items
        .into_iter()
        .map(|from| {
            let f = PathBuf::from(&from);
            let name = base_name(&f);
            let fail = |m: String| Moved { from: from.clone(), to: None, error: Some(m) };
            if f.parent() == Some(d.as_path()) {
                return fail(format!("{name} is already here"));
            }
            if d.starts_with(&f) {
                return fail(format!("{name} can't go inside itself"));
            }
            let to = unique_in(&d, &name);
            match move_path(&f, &to) {
                Ok(()) => Moved { from: from.clone(), to: Some(to.to_string_lossy().to_string()), error: None },
                Err(e) => fail(friendly(&e, &name)),
            }
        })
        .collect())
}

/// Undo for a move: put each item back at exactly where it was (or a free name next to it)
#[tauri::command]
async fn move_back(pairs: Vec<(String, String)>) -> Res<()> {
    let mut errs = Vec::new();
    for (now, was) in pairs {
        let (n, w) = (PathBuf::from(&now), PathBuf::from(&was));
        let target = if w.exists() { unique_in(w.parent().unwrap_or(Path::new("")), &base_name(&w)) } else { w };
        if let Err(e) = move_path(&n, &target) {
            errs.push(friendly(&e, &base_name(&n)));
        }
    }
    if errs.is_empty() { Ok(()) } else { Err(errs.join(". ")) }
}

#[tauri::command]
async fn rename_item(path: String, name: String) -> Res<String> {
    if let Some(m) = bad_name(&name) {
        return Err(m.into());
    }
    let p = PathBuf::from(&path);
    let to = p.with_file_name(name.trim());
    let case_only = to.to_string_lossy().to_lowercase() == path.to_lowercase();
    if to.exists() && !case_only {
        return Err("Something here already has that name".into());
    }
    fs::rename(&p, &to).map_err(|e| friendly(&e, &base_name(&p)))?;
    Ok(to.to_string_lossy().to_string())
}

#[tauri::command]
async fn new_folder(dir: String) -> Res<String> {
    let p = unique_in(Path::new(&dir), "New folder");
    fs::create_dir(&p).map_err(|e| friendly(&e, "the new folder"))?;
    Ok(p.to_string_lossy().to_string())
}

#[tauri::command]
async fn trash_items(paths: Vec<String>) -> Res<()> {
    trash::delete_all(&paths).map_err(|e| format!("Couldn't move that to the Recycle Bin: {e}"))
}

/// Undo for the Recycle Bin: restore the most recently deleted item with each original path
#[tauri::command]
async fn restore_items(paths: Vec<String>) -> Res<()> {
    let all = trash::os_limited::list().map_err(|e| format!("Couldn't read the Recycle Bin: {e}"))?;
    let mut pick = Vec::new();
    for p in &paths {
        let want = p.to_lowercase();
        if let Some(item) = all
            .iter()
            .filter(|i| i.original_path().to_string_lossy().to_lowercase() == want)
            .max_by_key(|i| i.time_deleted)
        {
            pick.push(item.clone());
        }
    }
    if pick.is_empty() {
        return Err("It isn't in the Recycle Bin any more".into());
    }
    trash::os_limited::restore_all(pick).map_err(|e| format!("Couldn't bring it back: {e}"))
}

#[tauri::command]
async fn open_item(path: String) -> Res<()> {
    if fs::metadata(&path).is_err() {
        return Err(format!("{} isn't there any more", base_name(Path::new(&path)).if_empty(&path)));
    }
    // Windows wants COM set up on the thread that asks the shell to open a file;
    // without it some apps (Photos, Store apps, Office) never start. Use a fresh thread.
    std::thread::spawn(move || {
        #[cfg(windows)]
        unsafe {
            #[link(name = "ole32")]
            extern "system" {
                fn CoInitializeEx(reserved: *const std::ffi::c_void, flags: u32) -> i32;
                fn CoUninitialize();
            }
            let hr = CoInitializeEx(std::ptr::null(), 0x2 | 0x4); // apartment-threaded, no OLE1 DDE
            let r = tauri_plugin_opener::open_path(&path, None::<&str>);
            if hr >= 0 { CoUninitialize(); }
            r
        }
        #[cfg(not(windows))]
        tauri_plugin_opener::open_path(&path, None::<&str>)
    })
    .join()
    .map_err(|_| "Windows couldn't open that".to_string())?
    .map_err(|e| format!("Windows couldn't open that: {e}"))
}

/// Starts a real Windows drag of the carried files, so they can be dropped into
/// another app (an email draft, a chat, Explorer). Always a copy: the originals stay put.
#[tauri::command]
fn drag_out(window: tauri::WebviewWindow, paths: Vec<String>) -> Res<()> {
    let files: Vec<PathBuf> = paths.into_iter().map(PathBuf::from).filter(|p| p.exists()).collect();
    if files.is_empty() {
        return Err("Those aren't there any more".into());
    }
    let w = window.clone();
    window
        .run_on_main_thread(move || {
            let icon = include_bytes!("../icons/64x64.png").to_vec();
            let _ = drag::start_drag(&w, drag::DragItem::Files(files), drag::Image::Raw(icon), |_, _| {}, drag::Options::default());
        })
        .map_err(|e| format!("Couldn't start the drag: {e}"))
}

/// Puts real files on the clipboard (the same thing Explorer's Copy does),
/// so Ctrl+V in an email, chat or folder pastes them.
#[tauri::command]
fn copy_files(paths: Vec<String>) -> Res<usize> {
    let files: Vec<String> = paths.into_iter().filter(|p| Path::new(p).exists()).collect();
    if files.is_empty() {
        return Err("Those aren't there any more".into());
    }
    #[cfg(windows)]
    {
        let _clip = clipboard_win::Clipboard::new_attempts(10).map_err(|e| format!("The clipboard is busy: {e}"))?;
        clipboard_win::empty().map_err(|e| format!("Couldn't copy: {e}"))?;
        clipboard_win::raw::set_file_list(&files).map_err(|e| format!("Couldn't copy: {e}"))?;
    }
    Ok(files.len())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            // never open taller or wider than the screen (minus the taskbar)
            use tauri::Manager;
            if let Some(w) = app.get_webview_window("main") {
                if let (Ok(Some(m)), Ok(size)) = (w.current_monitor(), w.outer_size()) {
                    let wa = m.work_area().size;
                    let fit = tauri::PhysicalSize::new(
                        size.width.min((wa.width as f64 * 0.94) as u32),
                        size.height.min((wa.height as f64 * 0.94) as u32),
                    );
                    if fit != size {
                        let _ = w.set_size(fit);
                        let _ = w.center();
                    }
                }
            }
            // Ctrl+Alt+E from anywhere brings Pebble to the front
            #[cfg(desktop)]
            {
                use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};
                let summon = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::ALT), Code::KeyE);
                app.handle().plugin(
                    tauri_plugin_global_shortcut::Builder::new()
                        .with_handler(move |app, sc, ev| {
                            if sc == &summon && ev.state() == ShortcutState::Pressed {
                                if let Some(w) = app.get_webview_window("main") {
                                    let _ = w.unminimize();
                                    let _ = w.show();
                                    let _ = w.set_focus();
                                }
                            }
                        })
                        .build(),
                )?;
                // another app may already own the combo; Pebble still runs without it
                let _ = app.global_shortcut().register(summon);
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            list_dir, drives, places, index, move_items, move_back, rename_item, new_folder, trash_items,
            restore_items, open_item, drag_out, copy_files
        ])
        .run(tauri::generate_context!())
        .expect("error while running Pebble");
}

/* ---------- tests: real file operations, only inside a throwaway temp folder ---------- */
#[cfg(test)]
mod tests {
    use super::*;
    use tauri::async_runtime::block_on;

    fn scratch(tag: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("pebble-test-{}-{tag}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(d.join("Inbox")).unwrap();
        fs::create_dir_all(d.join("Archive").join("Old")).unwrap();
        fs::write(d.join("Inbox").join("cat.gif"), b"meow").unwrap();
        fs::write(d.join("Inbox").join("notes.txt"), b"hello").unwrap();
        fs::write(d.join("Archive").join("cat.gif"), b"older cat").unwrap();
        d
    }
    fn s(p: &Path) -> String { p.to_string_lossy().to_string() }

    #[test]
    fn lists_and_counts() {
        let d = scratch("list");
        let es = block_on(list_dir(s(&d))).unwrap();
        let mut names: Vec<_> = es.iter().map(|e| (e.name.clone(), e.dir, e.count)).collect();
        names.sort();
        assert_eq!(names, vec![("Archive".into(), true, Some(2)), ("Inbox".into(), true, Some(2))]);
        assert!(block_on(list_dir(s(&d.join("nope")))).is_err());
        fs::remove_dir_all(&d).unwrap();
    }

    #[test]
    fn moves_with_unique_names_and_undo() {
        let d = scratch("move");
        let cat = s(&d.join("Inbox").join("cat.gif"));
        let res = block_on(move_items(vec![cat.clone()], s(&d.join("Archive")))).unwrap();
        let to = res[0].to.clone().expect("moved");
        assert!(to.ends_with("cat (2).gif"), "got {to}");
        assert_eq!(fs::read(&to).unwrap(), b"meow");
        assert!(!Path::new(&cat).exists());
        // already here, and inside itself
        let again = block_on(move_items(vec![to.clone()], s(&d.join("Archive")))).unwrap();
        assert!(again[0].error.as_deref().unwrap().contains("already here"));
        let inside = block_on(move_items(vec![s(&d.join("Archive"))], s(&d.join("Archive").join("Old")))).unwrap();
        assert!(inside[0].error.as_deref().unwrap().contains("inside itself"));
        // undo
        block_on(move_back(vec![(to.clone(), cat.clone())])).unwrap();
        assert_eq!(fs::read(&cat).unwrap(), b"meow");
        assert!(!Path::new(&to).exists());
        // folders move too
        let r = block_on(move_items(vec![s(&d.join("Inbox"))], s(&d.join("Archive").join("Old")))).unwrap();
        assert!(Path::new(r[0].to.as_ref().unwrap()).join("notes.txt").exists());
        fs::remove_dir_all(&d).unwrap();
    }

    #[test]
    fn renames_and_new_folders() {
        let d = scratch("rename");
        let inbox = s(&d.join("Inbox"));
        let a = block_on(new_folder(inbox.clone())).unwrap();
        let b = block_on(new_folder(inbox.clone())).unwrap();
        assert!(a.ends_with("New folder") && b.ends_with("New folder (2)"));
        let np = block_on(rename_item(s(&d.join("Inbox").join("notes.txt")), "Ideas.txt".into())).unwrap();
        assert!(np.ends_with("Ideas.txt") && Path::new(&np).exists());
        assert!(block_on(rename_item(np.clone(), "cat.gif".into())).unwrap_err().contains("already has that name"));
        assert!(block_on(rename_item(np.clone(), "a/b".into())).is_err());
        assert!(block_on(rename_item(np.clone(), "dot.".into())).is_err());
        let cased = block_on(rename_item(np.clone(), "ideas.txt".into())).unwrap();
        assert!(cased.ends_with("ideas.txt"));
        fs::remove_dir_all(&d).unwrap();
    }

    #[test]
    fn finds_nested_things() {
        let d = scratch("index");
        let ix = block_on(index(vec![s(&d)], 1000));
        let mut names: Vec<_> = ix.items.iter().map(|e| (e.name.clone(), e.depth)).collect();
        names.sort();
        assert!(names.contains(&("Old".into(), 1)) && names.contains(&("notes.txt".into(), 1)));
        assert_eq!(ix.items.len(), 6);
        assert!(block_on(index(vec![s(&d)], 3)).truncated);
        fs::remove_dir_all(&d).unwrap();
    }

    #[test]
    fn recycle_bin_round_trip() {
        let d = scratch("trash");
        let f = d.join("Inbox").join("pebble-recycle-test.txt");
        fs::write(&f, b"bin me").unwrap();
        block_on(trash_items(vec![s(&f)])).unwrap();
        assert!(!f.exists());
        block_on(restore_items(vec![s(&f)])).unwrap();
        assert_eq!(fs::read(&f).unwrap(), b"bin me");
        fs::remove_dir_all(&d).unwrap();
    }

    #[test]
    fn knows_places_and_drives() {
        let p = places();
        assert!(p.contains_key("home") && p.contains_key("downloads"));
        let ds = block_on(drives());
        assert!(ds.iter().any(|d| d.letter == "C:"), "drives: {:?}", ds.iter().map(|d| &d.letter).collect::<Vec<_>>());
    }

    #[cfg(windows)]
    #[test]
    fn copies_real_files_to_the_clipboard() {
        use clipboard_win::{formats, get_clipboard, set_clipboard};
        let before: Option<String> = get_clipboard(formats::Unicode).ok();
        let d = scratch("clip");
        let a = d.join("note.txt"); let b = d.join("pic.png");
        fs::write(&a, "hi").unwrap(); fs::write(&b, "x").unwrap();
        let paths = vec![a.to_string_lossy().to_string(), b.to_string_lossy().to_string(), d.join("gone.txt").to_string_lossy().to_string()];
        assert_eq!(copy_files(paths.clone()).unwrap(), 2);
        let got: Vec<String> = get_clipboard(formats::FileList).unwrap();
        assert_eq!(got, paths[..2].to_vec());
        assert!(copy_files(vec![d.join("nope").to_string_lossy().to_string()]).is_err());
        if let Some(t) = before { let _ = set_clipboard(formats::Unicode, t); }
        let _ = fs::remove_dir_all(&d);
    }
}
