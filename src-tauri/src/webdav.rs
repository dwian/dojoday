//! WebDAV client for sync (docs/Technik/Synchronisation.md, "Offene Schnittstelle"), also used by `caldav`.
//!
//! Provides only what sync needs: create folders, list, read and create files. Existing files
//! are never overwritten. Runs in Rust so credentials do not reach the UI and the WebView's CORS
//! rules do not apply. TLS via rustls with the Mozilla root certificates.

use percent_encoding::percent_decode_str;
use quick_xml::NsReader;
use quick_xml::events::Event;
use quick_xml::name::ResolveResult;
use reqwest::{Client, Method, StatusCode, Url};
use zeroize::Zeroizing;

const DAV_NS: &str = "DAV:";
const TIMEOUT: std::time::Duration = std::time::Duration::from_secs(30);

#[derive(Debug, thiserror::Error)]
pub enum WebDavError {
    #[error("invalid server address")]
    InvalidUrl,
    /// Credentials would otherwise be sent unencrypted.
    #[error("the server address must start with https://")]
    InsecureUrl,
    #[error("server unreachable: {0}")]
    Network(String),
    #[error("Anmeldung abgelehnt")]
    Unauthorized,
    #[error("folder not found on the server")]
    NotFound,
    #[error("unexpected server response: {0}")]
    Status(u16),
    #[error("server response not readable")]
    InvalidResponse,
}

type Result<T> = std::result::Result<T, WebDavError>;

/// Error text with all causes, e.g. "error sending request: … : connection refused".
fn error_chain(e: &dyn std::error::Error) -> String {
    let mut text = e.to_string();
    let mut current = e.source();
    while let Some(cause) = current {
        text.push_str(": ");
        text.push_str(&cause.to_string());
        current = cause.source();
    }
    text
}

/// Result of creating a new file.
#[derive(Debug, PartialEq, Eq)]
pub enum PutOutcome {
    Created,
    /// The file already existed and was not overwritten.
    AlreadyExists,
}

/// Folder entry.
#[derive(Debug, PartialEq, Eq)]
pub struct DirEntry {
    pub name: String,
    pub is_dir: bool,
}

pub struct WebDav {
    client: Client,
    /// Base URL, always ends with `/`.
    base: Url,
    user: String,
    password: Zeroizing<String>,
}

/// HTTPS is required. Exceptions: local addresses for tests on the own machine and, in debug
/// builds only, `10.0.2.2` (the host as seen from the Android emulator).
fn check_url(url: &Url) -> Result<()> {
    let local = matches!(url.host_str(), Some("localhost" | "127.0.0.1" | "[::1]"));
    let emulator_host = cfg!(debug_assertions) && url.host_str() == Some("10.0.2.2");
    match url.scheme() {
        "https" => Ok(()),
        "http" if local || emulator_host => Ok(()),
        "http" => Err(WebDavError::InsecureUrl),
        _ => Err(WebDavError::InvalidUrl),
    }
}

impl WebDav {
    pub fn new(base_url: &str, user: &str, password: &str) -> Result<Self> {
        let mut text = base_url.trim().to_string();
        if !text.ends_with('/') {
            text.push('/');
        }
        let base = Url::parse(&text).map_err(|_| WebDavError::InvalidUrl)?;
        check_url(&base)?;
        let client = Client::builder()
            .timeout(TIMEOUT)
            // No redirects: they could send the credentials to another server.
            .redirect(reqwest::redirect::Policy::none())
            .build()
            .map_err(|e| WebDavError::Network(error_chain(&e)))?;
        Ok(WebDav {
            client,
            base,
            user: user.to_string(),
            password: Zeroizing::new(password.to_string()),
        })
    }

    /// URL of a path below the base URL. Folders end with `/`.
    fn url(&self, path: &str) -> Result<Url> {
        // Encode each path segment separately so e.g. spaces are transferred correctly.
        let mut url = self.base.clone();
        {
            let mut segments = url
                .path_segments_mut()
                .map_err(|_| WebDavError::InvalidUrl)?;
            segments.pop_if_empty();
            for part in path.split('/') {
                if part == ".." {
                    return Err(WebDavError::InvalidUrl);
                }
                segments.push(part);
            }
        }
        Ok(url)
    }

    /// Base URL (ends with `/`).
    pub(crate) fn base(&self) -> &Url {
        &self.base
    }

    /// URL from a server response (`href`, absolute or as path). Only URLs on the same server
    /// (scheme, host, port) are accepted, so credentials never go to another server.
    pub(crate) fn resolve(&self, href: &str) -> Result<Url> {
        let url = self
            .base
            .join(href.trim())
            .map_err(|_| WebDavError::InvalidResponse)?;
        let same = url.scheme() == self.base.scheme()
            && url.host_str() == self.base.host_str()
            && url.port_or_known_default() == self.base.port_or_known_default();
        if same {
            Ok(url)
        } else {
            Err(WebDavError::InvalidResponse)
        }
    }

    pub(crate) fn request(&self, method: Method, url: Url) -> reqwest::RequestBuilder {
        self.client
            .request(method, url)
            .basic_auth(&self.user, Some(self.password.as_str()))
    }

    pub(crate) async fn send(&self, req: reqwest::RequestBuilder) -> Result<reqwest::Response> {
        let resp = req
            .send()
            .await
            .map_err(|e| WebDavError::Network(error_chain(&e)))?;
        match resp.status() {
            StatusCode::UNAUTHORIZED | StatusCode::FORBIDDEN => Err(WebDavError::Unauthorized),
            _ => Ok(resp),
        }
    }

    /// Creates a folder if missing. The parent folder must exist.
    pub async fn ensure_dir(&self, path: &str) -> Result<()> {
        let url = self.url(&format!("{path}/"))?;
        let resp = self
            .send(self.request(Method::from_bytes(b"MKCOL").unwrap(), url))
            .await?;
        match resp.status() {
            StatusCode::CREATED => Ok(()),
            // 405: folder already exists
            StatusCode::METHOD_NOT_ALLOWED => Ok(()),
            StatusCode::CONFLICT | StatusCode::NOT_FOUND => Err(WebDavError::NotFound),
            s => Err(WebDavError::Status(s.as_u16())),
        }
    }

    /// Checks that the base URL is reachable and the credentials are valid.
    pub async fn check(&self) -> Result<()> {
        self.list("").await.map(|_| ())
    }

    /// Folder entries (without subfolder contents). `""` is the base URL.
    pub async fn list(&self, dir: &str) -> Result<Vec<DirEntry>> {
        let url = if dir.is_empty() {
            self.base.clone()
        } else {
            self.url(&format!("{dir}/"))?
        };
        let body = r#"<?xml version="1.0" encoding="utf-8"?><d:propfind xmlns:d="DAV:"><d:prop><d:resourcetype/></d:prop></d:propfind>"#;
        let req = self
            .request(Method::from_bytes(b"PROPFIND").unwrap(), url.clone())
            .header("Depth", "1")
            .header("Content-Type", "application/xml; charset=utf-8")
            .body(body);
        let resp = self.send(req).await?;
        match resp.status() {
            StatusCode::MULTI_STATUS => {}
            StatusCode::NOT_FOUND => return Err(WebDavError::NotFound),
            s => return Err(WebDavError::Status(s.as_u16())),
        }
        let xml = resp
            .text()
            .await
            .map_err(|e| WebDavError::Network(error_chain(&e)))?;
        let own_path = decode_path(url.path());
        Ok(parse_propfind(&xml)?
            .into_iter()
            .filter_map(|(href, is_dir)| {
                let path = decode_path(href_path(&href));
                // The folder itself also appears in the response.
                if path.trim_end_matches('/') == own_path.trim_end_matches('/') {
                    return None;
                }
                let name = path.trim_end_matches('/').rsplit('/').next()?.to_string();
                Some(DirEntry { name, is_dir })
            })
            .collect())
    }

    /// Deletes a file or folder with its contents. A missing target is not an error.
    pub async fn delete(&self, path: &str) -> Result<()> {
        let resp = self
            .send(self.request(Method::DELETE, self.url(path)?))
            .await?;
        match resp.status() {
            s if s.is_success() => Ok(()),
            StatusCode::NOT_FOUND => Ok(()),
            s => Err(WebDavError::Status(s.as_u16())),
        }
    }

    /// None if the file does not exist.
    pub async fn get(&self, path: &str) -> Result<Option<Vec<u8>>> {
        let resp = self
            .send(self.request(Method::GET, self.url(path)?))
            .await?;
        match resp.status() {
            StatusCode::OK => {
                let bytes = resp
                    .bytes()
                    .await
                    .map_err(|e| WebDavError::Network(error_chain(&e)))?;
                Ok(Some(bytes.to_vec()))
            }
            StatusCode::NOT_FOUND => Ok(None),
            s => Err(WebDavError::Status(s.as_u16())),
        }
    }

    pub async fn exists(&self, path: &str) -> Result<bool> {
        let resp = self
            .send(self.request(Method::HEAD, self.url(path)?))
            .await?;
        match resp.status() {
            s if s.is_success() => Ok(true),
            StatusCode::NOT_FOUND => Ok(false),
            s => Err(WebDavError::Status(s.as_u16())),
        }
    }

    /// Creates a new file; an existing file stays unchanged.
    ///
    /// Two steps, because not every server honors the precondition (rclone ignores it):
    /// 1. check with HEAD first,
    /// 2. `If-None-Match: *` makes servers that support it reject an overwrite even if another
    ///    device creates the file between check and write (RFC 9110, 13.1.2).
    ///
    /// An overwrite is therefore only possible with concurrent writes on servers without support
    /// for the precondition. Log files are not affected because their names are unique.
    pub async fn put_new(&self, path: &str, content: Vec<u8>) -> Result<PutOutcome> {
        if self.exists(path).await? {
            return Ok(PutOutcome::AlreadyExists);
        }
        let req = self
            .request(Method::PUT, self.url(path)?)
            .header("If-None-Match", "*")
            .header("Content-Type", "application/octet-stream")
            .body(content);
        let resp = self.send(req).await?;
        match resp.status() {
            StatusCode::CREATED | StatusCode::NO_CONTENT | StatusCode::OK => {
                Ok(PutOutcome::Created)
            }
            StatusCode::PRECONDITION_FAILED => Ok(PutOutcome::AlreadyExists),
            StatusCode::CONFLICT | StatusCode::NOT_FOUND => Err(WebDavError::NotFound),
            s => Err(WebDavError::Status(s.as_u16())),
        }
    }
}

impl WebDav {
    /// Writes a file, replacing an existing one. Only for the key file when the password
    /// changes; log files are written with `put_new` only.
    pub async fn put(&self, path: &str, content: Vec<u8>) -> Result<()> {
        let req = self
            .request(Method::PUT, self.url(path)?)
            .header("Content-Type", "application/octet-stream")
            .body(content);
        let resp = self.send(req).await?;
        match resp.status() {
            StatusCode::CREATED | StatusCode::NO_CONTENT | StatusCode::OK => Ok(()),
            StatusCode::CONFLICT | StatusCode::NOT_FOUND => Err(WebDavError::NotFound),
            s => Err(WebDavError::Status(s.as_u16())),
        }
    }
}

/// Error text for network errors while reading a response (for other modules).
pub(crate) fn network_error(e: &reqwest::Error) -> WebDavError {
    WebDavError::Network(error_chain(e))
}

/// Path part of an `href`, which may be a full URL or a path.
fn href_path(href: &str) -> &str {
    match href.find("://") {
        Some(i) => href[i + 3..].find('/').map_or("/", |j| &href[i + 3 + j..]),
        None => href,
    }
}

fn decode_path(path: &str) -> String {
    percent_decode_str(path).decode_utf8_lossy().into_owned()
}

/// Reads `href` and whether it is a folder for each entry of a PROPFIND response (207).
fn parse_propfind(xml: &str) -> Result<Vec<(String, bool)>> {
    let mut reader = NsReader::from_str(xml);
    reader.config_mut().trim_text(true);

    let mut entries = Vec::new();
    let mut in_response = false;
    let mut in_href = false;
    let mut in_resourcetype = false;
    let mut href = String::new();
    let mut is_dir = false;

    loop {
        let (ns, event) = reader
            .read_resolved_event()
            .map_err(|_| WebDavError::InvalidResponse)?;
        let is_dav = matches!(&ns, ResolveResult::Bound(n) if n.as_ref() == DAV_NS);
        match event {
            Event::Start(e) if is_dav => match e.local_name().as_ref() {
                "response" => {
                    in_response = true;
                    href.clear();
                    is_dir = false;
                }
                "href" if in_response => in_href = true,
                "resourcetype" if in_response => in_resourcetype = true,
                "collection" if in_resourcetype => is_dir = true,
                _ => {}
            },
            // Empty elements like <d:resourcetype/> have no end event and change no state;
            // only <d:collection/> matters here.
            Event::Empty(e) if is_dav => {
                if e.local_name().as_ref() == "collection" && in_resourcetype {
                    is_dir = true;
                }
            }
            Event::End(e) if is_dav => match e.local_name().as_ref() {
                "response" => {
                    if !href.is_empty() {
                        entries.push((href.clone(), is_dir));
                    }
                    in_response = false;
                }
                "href" => in_href = false,
                "resourcetype" => in_resourcetype = false,
                _ => {}
            },
            Event::Text(t) if in_href => href.push_str(&t.xml10_content()),
            Event::GeneralRef(r) if in_href => {
                let c = match r
                    .resolve_char_ref()
                    .map_err(|_| WebDavError::InvalidResponse)?
                {
                    Some(c) => c,
                    None => match r.xml10_content().as_ref() {
                        "amp" => '&',
                        "lt" => '<',
                        "gt" => '>',
                        "quot" => '"',
                        "apos" => '\'',
                        _ => return Err(WebDavError::InvalidResponse),
                    },
                };
                href.push(c);
            }
            Event::Eof => break,
            _ => {}
        }
    }
    Ok(entries)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Shortened response of a Nextcloud (sabre/dav) to PROPFIND with Depth: 1.
    const NEXTCLOUD: &str = r#"<?xml version="1.0"?>
<d:multistatus xmlns:d="DAV:" xmlns:s="http://sabredav.org/ns" xmlns:oc="http://owncloud.org/ns">
 <d:response>
  <d:href>/remote.php/dav/files/anna/DojoDay/log/</d:href>
  <d:propstat><d:prop><d:resourcetype><d:collection/></d:resourcetype></d:prop>
   <d:status>HTTP/1.1 200 OK</d:status></d:propstat>
 </d:response>
 <d:response>
  <d:href>/remote.php/dav/files/anna/DojoDay/log/geraet-a__0190.log</d:href>
  <d:propstat><d:prop><d:resourcetype/></d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat>
 </d:response>
 <d:response>
  <d:href>/remote.php/dav/files/anna/DojoDay/log/Mit%20Leerzeichen%20&amp;%20Co/</d:href>
  <d:propstat><d:prop><d:resourcetype><d:collection/></d:resourcetype></d:prop>
   <d:status>HTTP/1.1 200 OK</d:status></d:propstat>
 </d:response>
</d:multistatus>"#;

    #[test]
    fn reads_propfind_response() {
        let entries = parse_propfind(NEXTCLOUD).unwrap();
        assert_eq!(
            entries,
            vec![
                ("/remote.php/dav/files/anna/DojoDay/log/".to_string(), true),
                (
                    "/remote.php/dav/files/anna/DojoDay/log/geraet-a__0190.log".to_string(),
                    false
                ),
                (
                    "/remote.php/dav/files/anna/DojoDay/log/Mit%20Leerzeichen%20&%20Co/"
                        .to_string(),
                    true
                ),
            ]
        );
    }

    #[test]
    fn propfind_with_other_prefix_and_full_urls() {
        // Other servers use other prefixes or full URLs in href.
        let xml = r#"<?xml version="1.0"?><multistatus xmlns="DAV:"><response>
            <href>https://dav.example.org/data/a.log</href>
            <propstat><prop><resourcetype/></prop></propstat></response></multistatus>"#;
        let entries = parse_propfind(xml).unwrap();
        assert_eq!(
            entries,
            vec![("https://dav.example.org/data/a.log".to_string(), false)]
        );
        assert_eq!(href_path(&entries[0].0), "/data/a.log");
    }

    #[test]
    fn ignores_foreign_namespaces() {
        let xml = r#"<?xml version="1.0"?><d:multistatus xmlns:d="DAV:" xmlns:x="urn:x">
            <d:response><d:href>/a</d:href><x:href>/falsch</x:href>
            <d:propstat><d:prop><d:resourcetype><x:collection/></d:resourcetype></d:prop></d:propstat>
            </d:response></d:multistatus>"#;
        assert_eq!(
            parse_propfind(xml).unwrap(),
            vec![("/a".to_string(), false)]
        );
    }

    #[test]
    fn rejects_broken_response() {
        assert!(parse_propfind("<d:multistatus xmlns:d=\"DAV:\"><d:response>").is_ok());
        assert!(parse_propfind("<a></b>").is_err());
    }

    #[test]
    fn https_only_except_local() {
        assert!(WebDav::new("https://cloud.example.org/dav", "u", "p").is_ok());
        assert!(WebDav::new("http://localhost:8080/", "u", "p").is_ok());
        assert!(matches!(
            WebDav::new("http://cloud.example.org/", "u", "p"),
            Err(WebDavError::InsecureUrl)
        ));
        assert!(matches!(
            WebDav::new("ftp://x/", "u", "p"),
            Err(WebDavError::InvalidUrl)
        ));
        assert!(matches!(
            WebDav::new("not a url", "u", "p"),
            Err(WebDavError::InvalidUrl)
        ));
    }

    #[test]
    fn paths_are_encoded_and_stay_below_base() {
        let dav = WebDav::new(
            "https://cloud.example.org/remote.php/dav/files/anna/DojoDay",
            "u",
            "p",
        )
        .unwrap();
        assert_eq!(
            dav.url("log/a b.log").unwrap().as_str(),
            "https://cloud.example.org/remote.php/dav/files/anna/DojoDay/log/a%20b.log"
        );
        assert!(matches!(dav.url("../fremd"), Err(WebDavError::InvalidUrl)));
    }

    /// Test against a real WebDAV server, e.g.:
    /// DOJODAY_WEBDAV_URL=http://localhost:8080/ DOJODAY_WEBDAV_USER=u DOJODAY_WEBDAV_PASS=p \
    ///   cargo test webdav_server -- --ignored
    #[tokio::test]
    #[ignore]
    async fn webdav_server() {
        let url = std::env::var("DOJODAY_WEBDAV_URL").expect("DOJODAY_WEBDAV_URL missing");
        let user = std::env::var("DOJODAY_WEBDAV_USER").unwrap_or_default();
        let pass = std::env::var("DOJODAY_WEBDAV_PASS").unwrap_or_default();
        let dav = WebDav::new(&url, &user, &pass).unwrap();

        dav.check().await.unwrap();
        let dir = format!("test-{}", std::process::id());
        dav.ensure_dir(&dir).await.unwrap();
        dav.ensure_dir(&dir).await.unwrap(); // second time: no error

        let path = format!("{dir}/a b.log");
        assert_eq!(
            dav.put_new(&path, b"eins".to_vec()).await.unwrap(),
            PutOutcome::Created
        );
        assert_eq!(
            dav.put_new(&path, b"zwei".to_vec()).await.unwrap(),
            PutOutcome::AlreadyExists
        );
        assert_eq!(dav.get(&path).await.unwrap().unwrap(), b"eins");
        assert_eq!(dav.get(&format!("{dir}/missing.log")).await.unwrap(), None);
        // `put` replaces (key file on password change)
        let replaced = format!("{dir}/keyfile.json");
        dav.put(&replaced, b"alt".to_vec()).await.unwrap();
        dav.put(&replaced, b"neu".to_vec()).await.unwrap();
        assert_eq!(dav.get(&replaced).await.unwrap().unwrap(), b"neu");
        dav.delete(&replaced).await.unwrap();

        let entries = dav.list(&dir).await.unwrap();
        assert_eq!(
            entries,
            vec![DirEntry {
                name: "a b.log".to_string(),
                is_dir: false
            }]
        );
        assert!(
            dav.list("")
                .await
                .unwrap()
                .iter()
                .any(|e| e.name == dir && e.is_dir)
        );

        dav.delete(&path).await.unwrap();
        assert_eq!(dav.get(&path).await.unwrap(), None);
        dav.delete(&path).await.unwrap(); // already gone: no error
        dav.delete(&dir).await.unwrap();
        assert!(!dav.list("").await.unwrap().iter().any(|e| e.name == dir));
    }
}
