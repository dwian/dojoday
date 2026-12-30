//! Calendar access via CalDAV (docs/de/Funktionen/Kalender.md).
//!
//! Separate from sync: own credentials, own keystore entry. The app only reads and writes its
//! own entries named `dojoday-<id>.ics`; other entries of the calendar are neither listed nor
//! read. Sync logic and the iCalendar format live in TypeScript (src/lib/calendar); this module
//! only handles authentication and HTTP. Credentials never leave Rust.

use quick_xml::NsReader;
use quick_xml::events::Event;
use quick_xml::name::ResolveResult;
use reqwest::{Method, StatusCode};
use serde::{Deserialize, Serialize};
use zeroize::Zeroizing;

use crate::secrets;
use crate::sync::{CmdError, err, keystore_err};
use crate::webdav::{WebDav, WebDavError, network_error};

const SECRET_CONFIG: &str = "caldav-config";
const DAV_NS: &str = "DAV:";
const CALDAV_NS: &str = "urn:ietf:params:xml:ns:caldav";
const NAME_PREFIX: &str = "dojoday-";

/// Credentials and chosen calendar, stored as JSON in the keystore.
#[derive(Serialize, Deserialize)]
struct Config {
    /// URL of the calendar collection, ends with `/`
    calendar: String,
    /// Display name of the calendar
    name: String,
    user: String,
    password: String,
}

impl Drop for Config {
    fn drop(&mut self) {
        use zeroize::Zeroize;
        self.password.zeroize();
    }
}

fn load_config() -> Result<Option<Config>, CmdError> {
    match secrets::get(SECRET_CONFIG).map_err(keystore_err)? {
        None => Ok(None),
        Some(json) => {
            let json = Zeroizing::new(json);
            serde_json::from_str(&json)
                .map(Some)
                .map_err(|e| err("CALDAV_NOT_CONFIGURED", e))
        }
    }
}

fn require_config() -> Result<Config, CmdError> {
    load_config()?.ok_or_else(|| err("CALDAV_NOT_CONFIGURED", "calendar not configured"))
}

fn connect(config: &Config) -> Result<WebDav, CmdError> {
    Ok(WebDav::new(
        &config.calendar,
        &config.user,
        &config.password,
    )?)
}

/// Names of own entries: `dojoday-` + letters, digits, `-`, `_` + `.ics`. Prevents the UI from
/// addressing arbitrary entries of the calendar.
fn check_name(name: &str) -> Result<(), CmdError> {
    let valid = name.starts_with(NAME_PREFIX)
        && name.ends_with(".ics")
        && name.len() <= 200
        && name[..name.len() - 4]
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_'));
    if valid {
        Ok(())
    } else {
        Err(err("CALDAV_INVALID_NAME", name))
    }
}

// ── PROPFIND ──────────────────────────────────────────────────────────────────

/// One entry of a PROPFIND response with the properties used here.
#[derive(Debug, Default, PartialEq, Eq)]
struct DavResponse {
    href: String,
    displayname: String,
    etag: String,
    is_calendar: bool,
    principal: Option<String>,
    home: Option<String>,
    /// Supported components (VEVENT, VTODO, …); empty if the server does not report them
    components: Vec<String>,
}

/// Parses a multi-status response (RFC 4918, RFC 4791).
fn parse_multistatus(xml: &str) -> Result<Vec<DavResponse>, WebDavError> {
    // No trim_text: it would also strip spaces next to entities like `&amp;`.
    // Values are trimmed at the end of each entry instead.
    let mut reader = NsReader::from_str(xml);
    let mut out = Vec::new();
    let mut cur: Option<DavResponse> = None;
    // Path of open elements as (namespace, name)
    let mut stack: Vec<(String, String)> = Vec::new();

    let ns_of = |r: &ResolveResult| match r {
        ResolveResult::Bound(n) => n.as_ref().to_string(),
        _ => String::new(),
    };

    loop {
        let (ns, event) = reader
            .read_resolved_event()
            .map_err(|_| WebDavError::InvalidResponse)?;
        let ns = ns_of(&ns);
        match event {
            Event::Start(e) => {
                let name = e.local_name().as_ref().to_string();
                if ns == DAV_NS && name == "response" {
                    cur = Some(DavResponse::default());
                }
                stack.push((ns, name));
            }
            Event::Empty(e) => {
                let name = e.local_name().as_ref().to_string();
                if let Some(r) = cur.as_mut() {
                    let parent = stack.last().map(|(n, l)| (n.as_str(), l.as_str()));
                    if ns == CALDAV_NS
                        && name == "calendar"
                        && parent == Some((DAV_NS, "resourcetype"))
                    {
                        r.is_calendar = true;
                    }
                    if ns == CALDAV_NS && name == "comp" {
                        for a in e.attributes().flatten() {
                            if a.key.local_name().as_ref() == "name" {
                                r.components.push(a.value.to_uppercase());
                            }
                        }
                    }
                }
            }
            Event::End(_) => {
                if let Some((n, l)) = stack.pop()
                    && n == DAV_NS
                    && l == "response"
                    && let Some(mut r) = cur.take()
                {
                    r.href = r.href.trim().to_string();
                    r.displayname = r.displayname.trim().to_string();
                    r.etag = r.etag.trim().to_string();
                    r.principal = r.principal.map(|p| p.trim().to_string());
                    r.home = r.home.map(|h| h.trim().to_string());
                    if !r.href.is_empty() {
                        out.push(r);
                    }
                }
            }
            Event::Text(t) => {
                let text = t.xml10_content().into_owned();
                append_text(&mut cur, &stack, &text);
            }
            Event::GeneralRef(r) => {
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
                append_text(&mut cur, &stack, &c.to_string());
            }
            Event::Eof => break,
            _ => {}
        }
    }
    Ok(out)
}

/// Assigns text to the matching field depending on the enclosing elements.
fn append_text(cur: &mut Option<DavResponse>, stack: &[(String, String)], text: &str) {
    let Some(r) = cur.as_mut() else { return };
    let n = stack.len();
    let at = |i: usize| stack.get(i).map(|(ns, l)| (ns.as_str(), l.as_str()));
    let last = if n >= 1 { at(n - 1) } else { None };
    let parent = if n >= 2 { at(n - 2) } else { None };
    match (last, parent) {
        (Some((DAV_NS, "href")), Some((DAV_NS, "response"))) => r.href.push_str(text),
        (Some((DAV_NS, "href")), Some((DAV_NS, "current-user-principal"))) => {
            r.principal.get_or_insert_with(String::new).push_str(text)
        }
        (Some((DAV_NS, "href")), Some((CALDAV_NS, "calendar-home-set"))) => {
            r.home.get_or_insert_with(String::new).push_str(text)
        }
        (Some((DAV_NS, "displayname")), _) => r.displayname.push_str(text),
        (Some((DAV_NS, "getetag")), _) => r.etag.push_str(text),
        _ => {}
    }
}

async fn propfind(
    dav: &WebDav,
    url: reqwest::Url,
    depth: &str,
    props: &str,
) -> Result<Vec<DavResponse>, WebDavError> {
    let body = format!(
        r#"<?xml version="1.0" encoding="utf-8"?><d:propfind xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav"><d:prop>{props}</d:prop></d:propfind>"#
    );
    let req = dav
        .request(Method::from_bytes(b"PROPFIND").unwrap(), url)
        .header("Depth", depth)
        .header("Content-Type", "application/xml; charset=utf-8")
        .body(body);
    let resp = dav.send(req).await?;
    match resp.status() {
        StatusCode::MULTI_STATUS => {}
        StatusCode::NOT_FOUND => return Err(WebDavError::NotFound),
        s => return Err(WebDavError::Status(s.as_u16())),
    }
    let xml = resp.text().await.map_err(|e| network_error(&e))?;
    parse_multistatus(&xml)
}

const PROPS_DISCOVER: &str = "<d:resourcetype/><d:displayname/><d:current-user-principal/><c:calendar-home-set/><c:supported-calendar-component-set/>";

// ── Commands ──────────────────────────────────────────────────────────────────

#[derive(Serialize)]
pub struct CalendarStatus {
    configured: bool,
    name: Option<String>,
    /// URL of the calendar (not secret); when it changes, the calendar sync starts over
    calendar: Option<String>,
}

#[derive(Serialize)]
pub struct CalendarInfo {
    href: String,
    name: String,
}

#[tauri::command]
pub async fn caldav_status() -> Result<CalendarStatus, CmdError> {
    Ok(match load_config()? {
        Some(c) => CalendarStatus {
            configured: true,
            name: Some(c.name.clone()),
            calendar: Some(c.calendar.clone()),
        },
        None => CalendarStatus {
            configured: false,
            name: None,
            calendar: None,
        },
    })
}

/// Finds the calendars (with events) of an account. `url` may be the server address
/// (e.g. `https://…/remote.php/dav` or `…/dav.php`), the account URL or a calendar URL.
/// Stores nothing; used by CalendarSettings before the user picks a calendar.
#[tauri::command]
pub async fn caldav_discover(
    url: String,
    user: String,
    password: String,
) -> Result<Vec<CalendarInfo>, CmdError> {
    let password = Zeroizing::new(password);
    let dav = WebDav::new(&url, &user, &password)?;
    discover(&dav).await
}

async fn discover(dav: &WebDav) -> Result<Vec<CalendarInfo>, CmdError> {
    let base = dav.base().clone();
    let first = propfind(dav, base.clone(), "0", PROPS_DISCOVER).await?;
    let me = first
        .into_iter()
        .next()
        .ok_or_else(|| err("CALDAV_NO_CALENDARS", "empty response"))?;
    if me.is_calendar {
        let name = if me.displayname.is_empty() {
            base.to_string()
        } else {
            me.displayname
        };
        return Ok(vec![CalendarInfo {
            href: base.to_string(),
            name,
        }]);
    }

    // Calendar home: given directly or found via the account (principal)
    let home = match me.home {
        Some(h) => h,
        None => {
            let principal = me
                .principal
                .ok_or_else(|| err("CALDAV_NO_CALENDARS", "no account found"))?;
            let p = propfind(dav, dav.resolve(&principal)?, "0", "<c:calendar-home-set/>").await?;
            p.into_iter()
                .find_map(|r| r.home)
                .ok_or_else(|| err("CALDAV_NO_CALENDARS", "no calendar home found"))?
        }
    };
    let home_url = dav.resolve(&home)?;
    let list = propfind(dav, home_url, "1", PROPS_DISCOVER).await?;
    let calendars: Vec<CalendarInfo> = list
        .into_iter()
        .filter(|r| {
            r.is_calendar && (r.components.is_empty() || r.components.iter().any(|c| c == "VEVENT"))
        })
        .filter_map(|r| {
            let url = dav.resolve(&r.href).ok()?;
            let name = if r.displayname.is_empty() {
                r.href.clone()
            } else {
                r.displayname
            };
            Some(CalendarInfo {
                href: url.to_string(),
                name,
            })
        })
        .collect();
    if calendars.is_empty() {
        return Err(err("CALDAV_NO_CALENDARS", "no calendars with events"));
    }
    Ok(calendars)
}

/// Checks access to the chosen calendar and stores the credentials.
#[tauri::command]
pub async fn caldav_setup(
    calendar: String,
    name: String,
    user: String,
    password: String,
) -> Result<(), CmdError> {
    let config = Config {
        calendar,
        name,
        user,
        password,
    };
    let dav = connect(&config)?;
    check_calendar(&dav).await?;
    let json = Zeroizing::new(
        serde_json::to_string(&config).map_err(|e| err("CALDAV_NOT_CONFIGURED", e))?,
    );
    secrets::set(SECRET_CONFIG, &json).map_err(keystore_err)
}

async fn check_calendar(dav: &WebDav) -> Result<(), CmdError> {
    let me = propfind(dav, dav.base().clone(), "0", "<d:resourcetype/>").await?;
    if me.iter().any(|r| r.is_calendar) {
        Ok(())
    } else {
        Err(err("CALDAV_NO_CALENDARS", "address is not a calendar"))
    }
}

/// Removes the credentials from this device; entries in the calendar remain.
#[tauri::command]
pub async fn caldav_disconnect() -> Result<(), CmdError> {
    secrets::delete(SECRET_CONFIG).map_err(keystore_err)
}

#[derive(Serialize, Debug)]
pub struct ItemInfo {
    name: String,
    etag: String,
}

/// Own entries of the calendar with ETag (names `dojoday-….ics` only).
#[tauri::command]
pub async fn caldav_list() -> Result<Vec<ItemInfo>, CmdError> {
    list_items(&connect(&require_config()?)?).await
}

async fn list_items(dav: &WebDav) -> Result<Vec<ItemInfo>, CmdError> {
    let list = propfind(dav, dav.base().clone(), "1", "<d:getetag/>").await?;
    Ok(list
        .into_iter()
        .filter_map(|r| {
            let url = dav.resolve(&r.href).ok()?;
            let name = url.path_segments()?.next_back()?.to_string();
            let name = percent_encoding::percent_decode_str(&name)
                .decode_utf8_lossy()
                .into_owned();
            check_name(&name).ok()?;
            Some(ItemInfo { name, etag: r.etag })
        })
        .collect())
}

#[derive(Serialize, Debug)]
pub struct ItemContent {
    content: String,
    etag: Option<String>,
}

fn etag_of(resp: &reqwest::Response) -> Option<String> {
    resp.headers()
        .get("etag")
        .and_then(|v| v.to_str().ok())
        .map(str::to_string)
}

fn item_url(dav: &WebDav, name: &str) -> Result<reqwest::Url, CmdError> {
    check_name(name)?;
    dav.base()
        .join(name)
        .map_err(|_| err("CALDAV_INVALID_NAME", name))
}

/// None if the entry does not exist (anymore).
#[tauri::command]
pub async fn caldav_get(name: String) -> Result<Option<ItemContent>, CmdError> {
    get_item(&connect(&require_config()?)?, &name).await
}

async fn get_item(dav: &WebDav, name: &str) -> Result<Option<ItemContent>, CmdError> {
    let resp = dav
        .send(dav.request(Method::GET, item_url(dav, name)?))
        .await?;
    match resp.status() {
        StatusCode::OK => {
            let etag = etag_of(&resp);
            let content = resp
                .text()
                .await
                .map_err(|e| CmdError::from(network_error(&e)))?;
            Ok(Some(ItemContent { content, etag }))
        }
        StatusCode::NOT_FOUND => Ok(None),
        s => Err(WebDavError::Status(s.as_u16()).into()),
    }
}

#[derive(Serialize, Debug)]
pub struct PutResult {
    /// New ETag, if the server reports one
    etag: Option<String>,
}

/// Writes an own entry. With `etag` only if unchanged (If-Match), without only if it does not
/// exist yet (If-None-Match). Otherwise fails with `CALDAV_CONFLICT`.
#[tauri::command]
pub async fn caldav_put(
    name: String,
    content: String,
    etag: Option<String>,
) -> Result<PutResult, CmdError> {
    put_item(
        &connect(&require_config()?)?,
        &name,
        content,
        etag.as_deref(),
    )
    .await
}

async fn put_item(
    dav: &WebDav,
    name: &str,
    content: String,
    etag: Option<&str>,
) -> Result<PutResult, CmdError> {
    let mut req = dav
        .request(Method::PUT, item_url(dav, name)?)
        .header("Content-Type", "text/calendar; charset=utf-8")
        .body(content);
    req = match etag {
        Some(e) => req.header("If-Match", e),
        None => req.header("If-None-Match", "*"),
    };
    let resp = dav.send(req).await?;
    match resp.status() {
        StatusCode::CREATED | StatusCode::NO_CONTENT | StatusCode::OK => Ok(PutResult {
            etag: etag_of(&resp),
        }),
        StatusCode::PRECONDITION_FAILED => Err(err("CALDAV_CONFLICT", name)),
        s => {
            let detail = resp.text().await.unwrap_or_default();
            Err(err(
                "CALDAV_REJECTED",
                format!(
                    "{}: {}",
                    s.as_u16(),
                    detail.chars().take(300).collect::<String>()
                ),
            ))
        }
    }
}

/// With `etag` only if unchanged. A missing entry is not an error.
#[tauri::command]
pub async fn caldav_delete(name: String, etag: Option<String>) -> Result<(), CmdError> {
    delete_item(&connect(&require_config()?)?, &name, etag.as_deref()).await
}

async fn delete_item(dav: &WebDav, name: &str, etag: Option<&str>) -> Result<(), CmdError> {
    let mut req = dav.request(Method::DELETE, item_url(dav, name)?);
    if let Some(e) = etag {
        req = req.header("If-Match", e);
    }
    let resp = dav.send(req).await?;
    match resp.status() {
        s if s.is_success() => Ok(()),
        StatusCode::NOT_FOUND => Ok(()),
        StatusCode::PRECONDITION_FAILED => Err(err("CALDAV_CONFLICT", name)),
        s => Err(WebDavError::Status(s.as_u16()).into()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn checks_names() {
        assert!(check_name("dojoday-0190a1b2-c3d4_2.ics").is_ok());
        assert!(check_name("dojoday-.ics").is_ok());
        assert!(check_name("andere.ics").is_err());
        assert!(check_name("dojoday-../x.ics").is_err());
        assert!(check_name("dojoday-a.txt").is_err());
    }

    #[test]
    fn reads_calendars_and_account_from_response() {
        let xml = r#"<?xml version="1.0"?>
<d:multistatus xmlns:d="DAV:" xmlns:cal="urn:ietf:params:xml:ns:caldav">
  <d:response>
    <d:href>/dav.php/calendars/anna/</d:href>
    <d:propstat><d:prop>
      <d:resourcetype><d:collection/></d:resourcetype>
      <d:current-user-principal><d:href>/dav.php/principals/anna/</d:href></d:current-user-principal>
      <cal:calendar-home-set><d:href>/dav.php/calendars/anna/</d:href></cal:calendar-home-set>
    </d:prop></d:propstat>
  </d:response>
  <d:response>
    <d:href>/dav.php/calendars/anna/privat/</d:href>
    <d:propstat><d:prop>
      <d:resourcetype><d:collection/><cal:calendar/></d:resourcetype>
      <d:displayname>Privat &amp; Familie</d:displayname>
      <cal:supported-calendar-component-set><cal:comp name="VEVENT"/><cal:comp name="VTODO"/></cal:supported-calendar-component-set>
      <d:getetag>"abc"</d:getetag>
    </d:prop></d:propstat>
  </d:response>
</d:multistatus>"#;
        let r = parse_multistatus(xml).unwrap();
        assert_eq!(r.len(), 2);
        assert!(!r[0].is_calendar);
        assert_eq!(r[0].principal.as_deref(), Some("/dav.php/principals/anna/"));
        assert_eq!(r[0].home.as_deref(), Some("/dav.php/calendars/anna/"));
        assert!(r[1].is_calendar);
        assert_eq!(r[1].displayname, "Privat & Familie");
        assert_eq!(r[1].components, vec!["VEVENT", "VTODO"]);
        assert_eq!(r[1].etag, "\"abc\"");
    }

    /// Test against a real CalDAV server (not part of the normal test run):
    ///   DOJODAY_CALDAV_URL=… DOJODAY_CALDAV_USER=… DOJODAY_CALDAV_PASS=… \
    ///   cargo test caldav_server -- --ignored
    /// The URL is the account URL; the first calendar found is used.
    #[tokio::test]
    #[ignore]
    async fn caldav_server() {
        let url = std::env::var("DOJODAY_CALDAV_URL").expect("DOJODAY_CALDAV_URL missing");
        let user = std::env::var("DOJODAY_CALDAV_USER").unwrap_or_default();
        let pass = std::env::var("DOJODAY_CALDAV_PASS").unwrap_or_default();
        let account = WebDav::new(&url, &user, &pass).unwrap();
        let calendars = discover(&account).await.unwrap();
        println!(
            "Kalender: {:?}",
            calendars
                .iter()
                .map(|c| (&c.name, &c.href))
                .collect::<Vec<_>>()
        );
        let dav = WebDav::new(&calendars[0].href, &user, &pass).unwrap();
        check_calendar(&dav).await.unwrap();

        let name = format!("dojoday-test-{}.ics", std::process::id());
        let ics = |summary: &str| {
            format!(
                "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//DojoDay//Test//DE\r\nBEGIN:VEVENT\r\nUID:{name}\r\nDTSTAMP:20270101T000000Z\r\nDTSTART;VALUE=DATE:20270301\r\nDTEND;VALUE=DATE:20270302\r\nSUMMARY:{summary}\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n"
            )
        };
        let first = put_item(&dav, &name, ics("Eins"), None).await.unwrap();
        // Creating again without ETag: conflict
        assert_eq!(
            put_item(&dav, &name, ics("Doppelt"), None)
                .await
                .unwrap_err()
                .code,
            "CALDAV_CONFLICT"
        );
        let listed = list_items(&dav).await.unwrap();
        let entry = listed
            .iter()
            .find(|i| i.name == name)
            .expect("entry missing from the list");
        let etag = first.etag.clone().unwrap_or_else(|| entry.etag.clone());
        assert_eq!(entry.etag, etag);
        let got = get_item(&dav, &name).await.unwrap().unwrap();
        assert!(got.content.contains("SUMMARY:Eins"));
        // Update with a valid ETag; afterwards the old one is invalid
        put_item(&dav, &name, ics("Zwei"), Some(&etag))
            .await
            .unwrap();
        assert_eq!(
            put_item(&dav, &name, ics("Drei"), Some(&etag))
                .await
                .unwrap_err()
                .code,
            "CALDAV_CONFLICT"
        );
        assert_eq!(
            delete_item(&dav, &name, Some(&etag))
                .await
                .unwrap_err()
                .code,
            "CALDAV_CONFLICT"
        );
        delete_item(&dav, &name, None).await.unwrap();
        assert!(get_item(&dav, &name).await.unwrap().is_none());
        delete_item(&dav, &name, None).await.unwrap(); // missing: no error
    }
}
