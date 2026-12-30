use serde::{Deserialize, Serialize};
use url::Url;

/// Trust zone classification implementing Section 5.1 & 11 of the Development Plan:
/// External sites are strictly isolated from Tauri IPC, internal tokens, and MCP tools.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum TrustZone {
    /// Built-in hanabok:// pages (Home, Bookmarks, History, Downloads, Settings)
    InternalPage,
    /// Trusted Hanabok web apps (*.hanabok.kr, localhost dev servers)
    TrustedApp,
    /// External websites (strictly zero Tauri IPC access)
    ExternalWeb,
    /// Blocked or unsupported URL schemes
    Blocked,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NormalizedUrl {
    pub url: String,
    pub trust_zone: TrustZone,
    pub is_https: bool,
    pub host: String,
}

pub fn classify_url(raw: &str) -> TrustZone {
    let trimmed = raw.trim();
    if trimmed.starts_with("hanabok://") {
        return TrustZone::InternalPage;
    }

    let Ok(parsed) = Url::parse(trimmed) else {
        return TrustZone::Blocked;
    };

    match parsed.scheme() {
        "http" | "https" => {
            let host = parsed.host_str().unwrap_or("").to_lowercase();
            if (parsed.scheme() == "https"
                && host == "hanabok-os.kim130727.workers.dev"
                && parsed.port().is_none())
                || host == "hanabok.kr"
                || host.ends_with(".hanabok.kr")
                || host == "localhost"
                || host == "127.0.0.1"
            {
                TrustZone::TrustedApp
            } else {
                TrustZone::ExternalWeb
            }
        }
        // Block javascript:, file:, vbscript:, data: top-level navigation
        _ => TrustZone::Blocked,
    }
}

pub fn normalize_input(input: &str, search_engine: &str) -> NormalizedUrl {
    let trimmed = input.trim();
    if trimmed.is_empty() {
        return NormalizedUrl {
            url: "hanabok://home".to_string(),
            trust_zone: TrustZone::InternalPage,
            is_https: true,
            host: "home".to_string(),
        };
    }

    if trimmed.starts_with("hanabok://") {
        let host = trimmed
            .trim_start_matches("hanabok://")
            .split('/')
            .next()
            .unwrap_or("home")
            .to_string();
        return NormalizedUrl {
            url: trimmed.to_string(),
            trust_zone: TrustZone::InternalPage,
            is_https: true,
            host,
        };
    }

    let lower = trimmed.to_lowercase();
    if lower.starts_with("javascript:")
        || lower.starts_with("vbscript:")
        || lower.starts_with("data:")
        || lower.starts_with("file:")
    {
        return NormalizedUrl {
            url: "hanabok://blocked".to_string(),
            trust_zone: TrustZone::Blocked,
            is_https: false,
            host: "blocked".to_string(),
        };
    }

    // Explicit scheme
    if trimmed.contains("://") {
        let zone = classify_url(trimmed);
        if zone == TrustZone::Blocked {
            return NormalizedUrl {
                url: "hanabok://blocked".to_string(),
                trust_zone: TrustZone::Blocked,
                is_https: false,
                host: "blocked".to_string(),
            };
        }
        if let Ok(parsed) = Url::parse(trimmed) {
            return NormalizedUrl {
                url: parsed.to_string(),
                trust_zone: zone,
                is_https: parsed.scheme() == "https",
                host: parsed.host_str().unwrap_or("").to_string(),
            };
        }
    }

    // Looks like a domain or localhost:port
    let looks_like_host = !trimmed.contains(' ')
        && (trimmed.contains('.')
            || trimmed.starts_with("localhost")
            || trimmed.starts_with("127.0.0.1"));

    if looks_like_host {
        let scheme = if trimmed.starts_with("localhost") || trimmed.starts_with("127.0.0.1") {
            "http"
        } else {
            "https"
        };
        let candidate = format!("{scheme}://{trimmed}");
        if let Ok(parsed) = Url::parse(&candidate) {
            let zone = classify_url(parsed.as_str());
            return NormalizedUrl {
                url: parsed.to_string(),
                trust_zone: zone,
                is_https: parsed.scheme() == "https",
                host: parsed.host_str().unwrap_or("").to_string(),
            };
        }
    }

    // Otherwise treat as a search query
    let encoded: String = url::form_urlencoded::byte_serialize(trimmed.as_bytes()).collect();
    let search_url = match search_engine {
        "naver" => format!("https://search.naver.com/search.naver?query={encoded}"),
        "duckduckgo" => format!("https://duckduckgo.com/?q={encoded}"),
        _ => format!("https://www.google.com/search?q={encoded}"),
    };
    let parsed = Url::parse(&search_url).unwrap();
    NormalizedUrl {
        url: search_url,
        trust_zone: TrustZone::ExternalWeb,
        is_https: true,
        host: parsed.host_str().unwrap_or("").to_string(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn classifies_internal_trusted_external_and_blocked() {
        assert_eq!(classify_url("hanabok://home"), TrustZone::InternalPage);
        assert_eq!(classify_url("https://hanabok-os.kim130727.workers.dev/c/demo/office"), TrustZone::TrustedApp);
        assert_eq!(classify_url("https://other.kim130727.workers.dev"), TrustZone::ExternalWeb);
        assert_eq!(classify_url("https://os.hanabok.kr"), TrustZone::TrustedApp);
        assert_eq!(classify_url("https://office.hanabok.kr/doc/1"), TrustZone::TrustedApp);
        assert_eq!(classify_url("http://localhost:3000"), TrustZone::TrustedApp);
        assert_eq!(classify_url("https://www.naver.com"), TrustZone::ExternalWeb);
        assert_eq!(classify_url("javascript:alert(1)"), TrustZone::Blocked);
        assert_eq!(classify_url("file:///C:/Windows/win.ini"), TrustZone::Blocked);
    }

    #[test]
    fn normalizes_domains_and_search_queries() {
        let domain = normalize_input("naver.com", "google");
        assert_eq!(domain.url, "https://naver.com/");
        assert_eq!(domain.trust_zone, TrustZone::ExternalWeb);

        let search = normalize_input("새누리3교회 주보", "naver");
        assert!(search.url.starts_with("https://search.naver.com/search.naver?query="));
        assert_eq!(search.trust_zone, TrustZone::ExternalWeb);

        let blocked = normalize_input("javascript:void(0)", "google");
        assert_eq!(blocked.trust_zone, TrustZone::Blocked);
        assert_eq!(blocked.url, "hanabok://blocked");
    }
}
