use crate::{active_webview, downloads_dir, open_tab, unique_path, USER_AGENT};
use arboard::{Clipboard, ImageData};
use data_url::DataUrl;
use image::ImageReader;
use reqwest::blocking::Client;
use std::io::{Cursor, Read};
use std::sync::Mutex;
use std::time::Duration;
use tauri::{menu::MenuBuilder, AppHandle, Emitter, Manager, Url};

type Result<T> = std::result::Result<T, Box<dyn std::error::Error>>;
const MAX_BYTES: u64 = 64 * 1024 * 1024;

#[derive(Default)]
pub struct State {
    clipboard: Mutex<Option<Clipboard>>,
    menu: Mutex<Option<tauri::menu::Menu<tauri::Wry>>>,
}

fn notice(app: &AppHandle, message: &str) {
    let _ = app.emit_to("toolbar", "context-notice", message);
}

pub fn request(app: &AppHandle, tab: &str) {
    let Ok(view) = active_webview(app) else {
        return;
    };
    if view.label() != tab {
        return;
    }
    let app = app.clone();
    let tab = tab.to_owned();
    let _ = view.eval_with_callback("window.__specterMenuTarget(0, 'menu')", move |json| {
        let Ok((sequence, image, link)) = serde_json::from_str::<(u32, bool, bool)>(&json) else {
            return;
        };
        let key = format!("context:{tab}:{sequence}");
        let app = app.clone();
        tauri::async_runtime::spawn_blocking(move || {
            if popup(&app, &key, image, link).is_err() {
                notice(&app, "Couldn’t show the menu.");
            }
        });
    });
}

fn popup(app: &AppHandle, key: &str, image: bool, link: bool) -> Result<()> {
    let mut menu = MenuBuilder::new(app);
    if image {
        menu = menu
            .text(format!("{key}:open-image"), "Open Image in New Tab")
            .text(format!("{key}:copy-image"), "Copy Image")
            .text(format!("{key}:address-image"), "Copy Image Address")
            .text(format!("{key}:download-image"), "Download Image");
    }
    if image && link {
        menu = menu.separator();
    }
    if link {
        menu = menu
            .text(format!("{key}:open-link"), "Open Link in New Tab")
            .text(format!("{key}:address-link"), "Copy Link Address")
            .text(format!("{key}:download-link"), "Download Linked File");
    }
    let menu = menu.build()?;
    *app.state::<State>().menu.lock().unwrap() = Some(menu.clone());
    app.get_window("main")
        .ok_or("missing window")?
        .popup_menu(&menu)?;
    Ok(())
}

pub fn select(app: &AppHandle, key: &str) {
    let mut parts = key.split(':');
    let (Some(tab), Some(id), Some(action)) = (parts.next(), parts.next(), parts.next()) else {
        return;
    };
    let Ok(view) = active_webview(app) else {
        return;
    };
    if view.label() != tab {
        return;
    }
    let Ok(id) = id.parse::<u32>() else { return };
    let script = format!(
        "window.__specterMenuTarget({id}, {})",
        serde_json::json!(action)
    );
    let action = action.to_owned();
    let app = app.clone();
    let _ = view.eval_with_callback(script, move |json| {
        let app = app.clone();
        let action = action.clone();
        tauri::async_runtime::spawn_blocking(move || {
            let Ok(url) = serde_json::from_str::<String>(&json) else {
                return notice(&app, "This item is no longer available.");
            };
            if perform(&app, &action, &url).is_err() {
                let message = match action.as_str() {
                    "copy-image" => "Couldn’t copy this image.",
                    "address-image" | "address-link" => "Couldn’t copy the address.",
                    "open-image" | "open-link" => "Couldn’t open this address.",
                    _ => "Download failed.",
                };
                notice(&app, message);
            }
        });
    });
}

fn perform(app: &AppHandle, action: &str, url: &str) -> Result<()> {
    match action {
        "open-image" | "open-link" => {
            let target = Url::parse(url)?;
            if !matches!(target.scheme(), "http" | "https" | "blob")
                && !url.starts_with("data:image/")
            {
                return Err("unsupported address".into());
            }
            open_tab(app, url.to_owned(), false)?;
        }
        "copy-image" | "address-image" | "address-link" => {
            let image = if action == "copy-image" {
                Some(image_data(url)?)
            } else {
                None
            };
            let state = app.state::<State>();
            let mut clipboard = state.clipboard.lock().unwrap();
            if clipboard.is_none() {
                *clipboard = Some(Clipboard::new()?);
            }
            let clipboard = clipboard.as_mut().unwrap();
            if let Some(image) = image {
                clipboard.set_image(image)?;
                notice(app, "Image copied");
            } else {
                clipboard.set_text(url)?;
                notice(app, "Address copied");
            }
        }
        "download-image" | "download-link" if url != "handled" => {
            let image = action == "download-image";
            let resource = fetch(url, image)?;
            let name = filename(&resource.name, &resource.mime, image)?;
            let dir = downloads_dir(app);
            let _ = app.emit_to("toolbar", "download-started", &name);
            let saved = save(resource.body, &dir, &name);
            let _ = app.emit_to("toolbar", "download-finished", saved.is_ok());
        }
        _ => {}
    }
    Ok(())
}

struct Resource {
    body: Box<dyn Read>,
    name: String,
    mime: String,
}

fn fetch(address: &str, image: bool) -> Result<Resource> {
    if address.starts_with("data:") {
        if address.len() > (MAX_BYTES * 4 / 3 + 128) as usize {
            return Err("data URL too large".into());
        }
        let data = DataUrl::process(address)?;
        let mime = data.mime_type();
        return Ok(Resource {
            body: Box::new(Cursor::new(data.decode_to_vec()?.0)),
            name: String::new(),
            mime: format!("{}/{}", mime.type_, mime.subtype),
        });
    }
    let url = Url::parse(address)?;
    if !matches!(url.scheme(), "http" | "https")
        || !url.username().is_empty()
        || url.password().is_some()
    {
        return Err("unsupported address".into());
    }
    let client = Client::builder()
        .user_agent(USER_AGENT)
        .connect_timeout(Duration::from_secs(10))
        .timeout(Duration::from_secs(120))
        .build()?;
    let mut request = client.get(url);
    if image {
        request = request.header(
            reqwest::header::ACCEPT,
            "image/png,image/webp,image/jpeg,image/gif,image/*;q=0.8",
        );
    }
    let response = request.send()?.error_for_status()?;
    let mime = response
        .headers()
        .get(reqwest::header::CONTENT_TYPE)
        .and_then(|value| value.to_str().ok())
        .and_then(|value| value.split(';').next())
        .unwrap_or_default()
        .trim()
        .to_ascii_lowercase();
    let name = response
        .url()
        .path_segments()
        .and_then(|mut path| path.next_back())
        .unwrap_or_default()
        .to_owned();
    Ok(Resource {
        body: Box::new(response),
        name,
        mime,
    })
}

fn image_data(url: &str) -> Result<ImageData<'static>> {
    let mut bytes = Vec::new();
    fetch(url, true)?
        .body
        .take(MAX_BYTES + 1)
        .read_to_end(&mut bytes)?;
    if bytes.len() > MAX_BYTES as usize {
        return Err("image too large".into());
    }
    let reader = || ImageReader::new(Cursor::new(&bytes)).with_guessed_format();
    let (width, height) = reader()?.into_dimensions()?;
    if u64::from(width) * u64::from(height) > 32_000_000 {
        return Err("image too large".into());
    }
    let pixels = reader()?.decode()?.into_rgba8();
    Ok(ImageData {
        width: pixels.width() as usize,
        height: pixels.height() as usize,
        bytes: pixels.into_raw().into(),
    })
}

fn filename(raw: &str, mime: &str, image: bool) -> Result<String> {
    let decoded = percent_encoding::percent_decode_str(raw).decode_utf8_lossy();
    let mut name: String = decoded
        .chars()
        .filter(|c| !c.is_control() && !"/\\:*?\"<>|".contains(*c))
        .take(100)
        .collect();
    name = name.trim_matches([' ', '.']).to_owned();
    if name.is_empty() {
        name = if image { "image" } else { "download" }.into();
    }
    if image {
        let extension = match mime {
            "image/jpeg" => "jpg",
            "image/png" => "png",
            "image/webp" => "webp",
            "image/gif" => "gif",
            "image/svg+xml" => "svg",
            "image/avif" => "avif",
            "image/bmp" => "bmp",
            "image/x-icon" => "ico",
            _ if mime.starts_with("image/")
                || mime == "application/octet-stream"
                || mime.is_empty() =>
            {
                "img"
            }
            _ => return Err("expected image".into()),
        };
        let lower = name.to_ascii_lowercase();
        if !lower.ends_with(&format!(".{extension}"))
            && !(extension == "jpg" && lower.ends_with(".jpeg"))
        {
            name.push('.');
            name.push_str(extension);
        }
    }
    Ok(name)
}

fn save(mut body: impl Read, dir: &std::path::Path, name: &str) -> Result<()> {
    std::fs::create_dir_all(dir)?;
    let mut file = tempfile::NamedTempFile::new_in(dir)?;
    if std::io::copy(&mut body, &mut file)? == 0 {
        return Err("empty response".into());
    }
    file.persist_noclobber(unique_path(dir.join(name)))?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    const PNG: &str = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

    #[test]
    fn clipboard_payload_is_decoded_rgba() {
        let image = image_data(PNG).unwrap();
        assert_eq!((image.width, image.height), (1, 1));
        assert_eq!(image.bytes.as_ref(), &[0, 0, 0, 255]);
        assert!(image_data("data:image/png,not-an-image").is_err());
    }

    #[test]
    fn downloads_preserve_original_bytes_and_existing_files() {
        let dir = tempfile::tempdir().unwrap();
        let resource = fetch(PNG, true).unwrap();
        let name = filename(&resource.name, &resource.mime, true).unwrap();
        assert_eq!(name, "image.png");
        std::fs::write(dir.path().join(&name), b"existing").unwrap();
        save(resource.body, dir.path(), &name).unwrap();
        assert_eq!(std::fs::read(dir.path().join(&name)).unwrap(), b"existing");
        let original = DataUrl::process(PNG).unwrap().decode_to_vec().unwrap().0;
        assert_eq!(
            std::fs::read(dir.path().join("image (1).png")).unwrap(),
            original
        );
        assert!(save(std::io::empty(), dir.path(), "empty").is_err());
        assert!(!dir.path().join("empty").exists());
    }

    #[test]
    fn web_downloads_reject_unsafe_paths_and_non_images() {
        assert_eq!(
            filename("..%2F..%5Cphoto%20one", "image/webp", true).unwrap(),
            "photo one.webp"
        );
        assert_eq!(filename("a.jpeg", "image/jpeg", true).unwrap(), "a.jpeg");
        assert!(filename("photo.png", "text/html", true).is_err());
        assert!(fetch("file:///etc/hosts", false).is_err());
        assert!(fetch("javascript:alert(1)", false).is_err());
    }
}
