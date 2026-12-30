//! Speech-to-text providers. Groq and self-hosted servers speak the OpenAI
//! audio API (a multipart `POST {base_url}/audio/transcriptions` answered with
//! `{"text": "..."}`); Google and Deepgram have their own JSON/raw-audio
//! endpoints, handled alongside it. `local` runs a model on this computer
//! instead (see `local`).

use crate::local;
use crate::settings::Settings;
use serde::{Deserialize, Serialize};
use std::fmt;
use std::time::Duration;

pub const CUSTOM: &str = "custom";
/// The provider a fresh install starts with.
pub const DEFAULT_PROVIDER: &str = "groq";
pub const DEFAULT_CUSTOM_BASE_URL: &str = "http://localhost:8000/v1";

/// Google's pre-recorded transcription runs on the Interactions API, with the
/// audio inline (20 MB request limit; dictations are far below it).
const GOOGLE_BASE_URL: &str = "https://generativelanguage.googleapis.com/v1beta";
const DEEPGRAM_BASE_URL: &str = "https://api.deepgram.com/v1";

/// Long dictations take a while to upload and decode; past this the request
/// is abandoned.
const REQUEST_TIMEOUT: Duration = Duration::from_secs(120);

/// Whisper reads at most 224 prompt tokens; stay well under so providers
/// never reject the vocabulary hint.
const MAX_PROMPT_CHARS: usize = 600;

#[derive(Serialize, Debug, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Provider {
    pub id: &'static str,
    pub label: &'static str,
    pub base_url: &'static str,
    pub default_model: &'static str,
    /// Suggestions; any other model id the provider serves also works.
    pub models: &'static [&'static str],
    /// The custom provider may be a local server that needs no key.
    pub requires_api_key: bool,
    pub api_key_url: Option<&'static str>,
}

pub const PROVIDERS: &[Provider] = &[
    Provider {
        id: DEFAULT_PROVIDER,
        label: "Groq",
        base_url: "https://api.groq.com/openai/v1",
        default_model: "whisper-large-v3-turbo",
        models: &["whisper-large-v3-turbo", "whisper-large-v3"],
        requires_api_key: true,
        api_key_url: Some("https://console.groq.com/keys"),
    },
    Provider {
        id: "google",
        label: "Google",
        base_url: GOOGLE_BASE_URL,
        default_model: "gemini-transcribe-1",
        models: &["gemini-transcribe-1"],
        requires_api_key: true,
        api_key_url: Some("https://aistudio.google.com/apikey"),
    },
    Provider {
        id: "deepgram",
        label: "Deepgram",
        base_url: DEEPGRAM_BASE_URL,
        default_model: "nova-3",
        models: &["nova-3", "nova-3-general", "nova-2"],
        requires_api_key: true,
        api_key_url: Some("https://console.deepgram.com/signup?jump=keys"),
    },
    Provider {
        id: CUSTOM,
        label: "Custom",
        base_url: DEFAULT_CUSTOM_BASE_URL,
        default_model: "whisper-1",
        models: &[],
        requires_api_key: false,
        api_key_url: None,
    },
    // A model downloaded to this computer; `models` are its three, and the
    // default is only a fallback: `local::chosen` picks one for the
    // language.
    Provider {
        id: local::ID,
        label: local::LABEL,
        base_url: "",
        default_model: local::COHERE_NANO,
        models: &[local::COHERE_NANO, local::PARAKEET, local::WHISPER],
        requires_api_key: false,
        api_key_url: None,
    },
];

pub fn find(id: &str) -> Option<&'static Provider> {
    PROVIDERS.iter().find(|p| p.id == id)
}

/// The providers as the interface shows them.
pub fn all() -> Vec<Provider> {
    PROVIDERS.to_vec()
}

/// The HTTP client every request goes through.
pub(crate) fn http_client(timeout: Duration) -> reqwest::Result<reqwest::Client> {
    reqwest::Client::builder()
        .timeout(timeout)
        .user_agent(concat!(
            "Hablar/",
            env!("CARGO_PKG_VERSION"),
            " (+https://github.com/Hembitec/Hablar)"
        ))
        .build()
}

/// Why a transcription failed, in terms the interface can explain. Also
/// saved with a dictation that couldn't be sent (see `pending`).
#[derive(Serialize, Deserialize, Debug, Clone, PartialEq)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum TranscribeError {
    UnknownProvider,
    MissingApiKey {
        provider: String,
    },
    MissingBaseUrl,
    /// 401/403: the key is wrong or lacks access.
    Unauthorized {
        provider: String,
    },
    /// 429: rate-limited or out of credit.
    RateLimited {
        provider: String,
    },
    Offline {
        provider: String,
    },
    Timeout {
        provider: String,
    },
    Rejected {
        provider: String,
        status: u16,
        message: String,
    },
    InvalidResponse {
        provider: String,
    },
    /// On this computer: the chosen model isn't downloaded (or was deleted).
    ModelMissing {
        provider: String,
    },
    /// On this computer: the engine failed to load the model or to run it.
    LocalFailed {
        provider: String,
        detail: String,
    },
}

impl TranscribeError {
    /// A failure that may well be gone a moment later: the network dropped,
    /// or the service had a passing problem (5xx). Not a timeout: two
    /// minutes have gone by already, and the same upload would likely take
    /// as long again. Not a refusal (another 4xx, a missing or refused key):
    /// sending the same thing changes nothing.
    pub fn is_transient(&self) -> bool {
        match self {
            Self::Offline { .. } => true,
            Self::Rejected { status, .. } => (500..600).contains(status),
            _ => false,
        }
    }
}

impl fmt::Display for TranscribeError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::UnknownProvider => write!(f, "unknown provider"),
            Self::MissingApiKey { provider } => write!(f, "no API key for {provider}"),
            Self::MissingBaseUrl => write!(f, "no base URL for the custom provider"),
            Self::Unauthorized { provider } => write!(f, "{provider} refused the API key"),
            Self::RateLimited { provider } => write!(f, "{provider} rate limit reached"),
            Self::Offline { provider } => write!(f, "could not reach {provider}"),
            Self::Timeout { provider } => write!(f, "{provider} did not answer in time"),
            Self::Rejected {
                provider,
                status,
                message,
            } => write!(f, "{provider} answered {status}: {message}"),
            Self::InvalidResponse { provider } => {
                write!(f, "{provider} returned an unexpected response")
            }
            Self::ModelMissing { provider } => {
                write!(f, "{provider}: the speech model is not downloaded")
            }
            Self::LocalFailed { provider, detail } => write!(f, "{provider} failed: {detail}"),
        }
    }
}

/// The wire format a provider expects.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Protocol {
    /// Multipart `/audio/transcriptions`, `{"text": "..."}`.
    OpenAi,
    /// Google's Interactions API: JSON with base64 WAV in, `steps[0]...text` out.
    Google,
    /// Deepgram's `/listen`: raw WAV in, `results.channels[0]...transcript` out.
    Deepgram,
}

/// One transcription request, resolved from the settings before any audio is
/// sent so a misconfiguration fails at once.
#[derive(Debug)]
pub struct Request {
    label: String,
    endpoint: String,
    api_key: String,
    model: String,
    language: Option<String>,
    prompt: Option<String>,
    protocol: Protocol,
    /// `local` only: the downloaded model to run.
    local: Option<LocalRequest>,
}

#[derive(Debug)]
struct LocalRequest {
    model: &'static local::Model,
    path: std::path::PathBuf,
    vocabulary: Vec<String>,
}

impl Request {
    pub fn from_settings(settings: &Settings) -> Result<Self, TranscribeError> {
        let provider = find(&settings.provider).ok_or(TranscribeError::UnknownProvider)?;
        let label = provider.label.to_string();
        let language = match settings.language.trim() {
            "" | "auto" => None,
            language => Some(language.to_string()),
        };

        if provider.id == local::ID {
            let model = local::chosen(settings);
            let path = local::ready_path(model).ok_or(TranscribeError::ModelMissing {
                provider: label.clone(),
            })?;
            return Ok(Self {
                label,
                endpoint: String::new(),
                api_key: String::new(),
                model: model.id.to_string(),
                language,
                prompt: None,
                protocol: Protocol::OpenAi,
                local: Some(LocalRequest {
                    model,
                    path,
                    vocabulary: if model.supports_vocabulary {
                        vocabulary_terms(&settings.vocabulary)
                    } else {
                        Vec::new()
                    },
                }),
            });
        }

        let api_key = settings
            .api_keys
            .get(provider.id)
            .map(|key| key.trim().to_string())
            .unwrap_or_default();
        if provider.requires_api_key && api_key.is_empty() {
            return Err(TranscribeError::MissingApiKey { provider: label });
        }

        let model = settings
            .models
            .get(provider.id)
            .map(|model| model.trim())
            .filter(|model| !model.is_empty())
            .unwrap_or(provider.default_model)
            .to_string();

        let base_url = match provider.id {
            CUSTOM => settings.custom_base_url.trim(),
            _ => provider.base_url,
        };
        if base_url.is_empty() {
            return Err(TranscribeError::MissingBaseUrl);
        }
        let (endpoint, protocol) = match provider.id {
            "google" => (
                format!("{}/interactions", GOOGLE_BASE_URL),
                Protocol::Google,
            ),
            "deepgram" => (format!("{}/listen", DEEPGRAM_BASE_URL), Protocol::Deepgram),
            _ => (
                format!("{}/audio/transcriptions", base_url.trim_end_matches('/')),
                Protocol::OpenAi,
            ),
        };

        Ok(Self {
            label,
            endpoint,
            api_key,
            model,
            language,
            prompt: vocabulary_prompt(&settings.vocabulary),
            protocol,
            local: None,
        })
    }

    pub fn provider_label(&self) -> &str {
        &self.label
    }

    /// Runs on this computer: nothing is sent, and a native crash could
    /// end Hablar mid-way (see `dictation`).
    pub fn is_local(&self) -> bool {
        self.local.is_some()
    }
}

/// The vocabulary's terms, as many as fit in Whisper's prompt.
pub(crate) fn vocabulary_terms(vocabulary: &str) -> Vec<String> {
    let mut terms = Vec::new();
    let mut length = 0;
    let words = vocabulary
        .split([',', '\n'])
        .map(str::trim)
        .filter(|w| !w.is_empty());
    for word in words {
        let separator = if terms.is_empty() { 0 } else { 2 };
        if length + separator + word.len() > MAX_PROMPT_CHARS {
            break;
        }
        length += separator + word.len();
        terms.push(word.to_string());
    }
    terms
}

/// Whisper takes a free-text prompt rather than a word list; naming the
/// vocabulary there biases it toward those spellings.
fn vocabulary_prompt(vocabulary: &str) -> Option<String> {
    let terms = vocabulary_terms(vocabulary);
    (!terms.is_empty()).then(|| terms.join(", "))
}

/// The samples of a WAV file as `audio::encode_wav` writes it (16 kHz mono,
/// 16-bit), for the model on this computer.
pub(crate) fn decode_wav(wav: &[u8]) -> Option<Vec<f32>> {
    let reader = hound::WavReader::new(std::io::Cursor::new(wav)).ok()?;
    let spec = reader.spec();
    if spec.channels != 1 || spec.sample_rate != crate::audio::SAMPLE_RATE {
        return None;
    }
    match spec.sample_format {
        hound::SampleFormat::Int => reader
            .into_samples::<i16>()
            .map(|s| s.map(|s| s as f32 / 32_768.0))
            .collect::<Result<_, _>>()
            .ok(),
        hound::SampleFormat::Float => reader.into_samples::<f32>().collect::<Result<_, _>>().ok(),
    }
}

/// Transcribes on this computer.
async fn transcribe_here(
    request: &Request,
    local: &LocalRequest,
    wav: &[u8],
) -> Result<String, TranscribeError> {
    let samples = decode_wav(wav).ok_or_else(|| TranscribeError::LocalFailed {
        provider: request.label.clone(),
        detail: "the recording could not be read".to_string(),
    })?;
    log::info!(
        "Transcribing {:.1}s here with {} (language={:?}, vocabulary={})",
        samples.len() as f64 / crate::audio::SAMPLE_RATE as f64,
        local.model.id,
        request.language,
        !local.vocabulary.is_empty()
    );
    let job = local::Job {
        model: local.model,
        path: local.path.clone(),
        language: request.language.clone(),
        vocabulary: local.vocabulary.clone(),
    };
    local::transcribe(job, samples)
        .await
        .map(|text| text.trim().to_string())
}

#[derive(Deserialize)]
struct TranscriptionResponse {
    text: String,
}

type TextExtractor = fn(&str, &str) -> Result<String, TranscribeError>;

/// The request and response reader for the provider's wire format.
fn openai_request(
    client: &reqwest::Client,
    request: &Request,
    wav: Vec<u8>,
) -> (reqwest::RequestBuilder, TextExtractor) {
    let file = reqwest::multipart::Part::bytes(wav)
        .file_name("dictation.wav")
        .mime_str("audio/wav")
        .expect("audio/wav is a valid mime type");
    let mut form = reqwest::multipart::Form::new()
        .part("file", file)
        .text("model", request.model.clone())
        .text("response_format", "json")
        .text("temperature", "0");
    if let Some(language) = &request.language {
        form = form.text("language", language.clone());
    }
    if let Some(prompt) = &request.prompt {
        form = form.text("prompt", prompt.clone());
    }
    let mut http = client.post(&request.endpoint).multipart(form);
    if !request.api_key.is_empty() {
        http = http.bearer_auth(&request.api_key);
    }
    (http, |body, provider| {
        let parsed: TranscriptionResponse =
            serde_json::from_str(body).map_err(|_| TranscribeError::InvalidResponse {
                provider: provider.to_string(),
            })?;
        Ok(parsed.text)
    })
}

/// Google's Interactions API takes JSON with the WAV inline as base64, and
/// answers with `steps[0].content[0].text`.
fn google_request(
    client: &reqwest::Client,
    request: &Request,
    wav: &[u8],
) -> (reqwest::RequestBuilder, TextExtractor) {
    use base64::{engine::general_purpose::STANDARD, Engine as _};
    let mut config = serde_json::Map::new();
    if let Some(language) = &request.language {
        config.insert(
            "language_codes".to_string(),
            serde_json::json!([google_language(language)]),
        );
    }
    if let Some(prompt) = &request.prompt {
        let terms: Vec<&str> = prompt.split(", ").filter(|t| !t.is_empty()).collect();
        if !terms.is_empty() {
            config.insert("custom_vocabulary".to_string(), serde_json::json!(terms));
        }
    }
    let mut body = serde_json::json!({
        "model": request.model,
        "input": [{
            "type": "audio",
            "data": STANDARD.encode(wav),
            "mime_type": "audio/wav"
        }],
    });
    if !config.is_empty() {
        body["generation_config"] = serde_json::json!({ "transcription_config": config });
    }
    let http = client
        .post(&request.endpoint)
        .header("x-goog-api-key", &request.api_key)
        .header("Api-Revision", "2026-05-20")
        .json(&body);
    (http, |body, provider| {
        json_text(body, "/steps/0/content/0/text", provider)
    })
}

/// Google expects BCP-47 tags such as `fr-FR`, while settings use ISO 639-1.
fn google_language(code: &str) -> String {
    let region = match code {
        "en" => "US",
        "fr" => "FR",
        "de" => "DE",
        "es" => "ES",
        "it" => "IT",
        "pt" => "BR",
        "zh" => "CN",
        "ja" => "JP",
        "ko" => "KR",
        "ar" => "SA",
        "nl" => "NL",
        "pl" => "PL",
        "ru" => "RU",
        "el" => "GR",
        "vi" => "VN",
        _ => "",
    };
    if code.contains('-') {
        code.to_string()
    } else if region.is_empty() {
        code.to_string()
    } else {
        format!("{code}-{region}")
    }
}

/// Deepgram takes the raw WAV bytes, with `Authorization: Token <key>` and
/// options in the query string.
fn deepgram_request(
    client: &reqwest::Client,
    request: &Request,
    wav: &[u8],
) -> Result<(reqwest::RequestBuilder, TextExtractor), TranscribeError> {
    let mut url =
        reqwest::Url::parse(&request.endpoint).map_err(|_| TranscribeError::MissingBaseUrl)?;
    {
        let mut query = url.query_pairs_mut();
        query.append_pair("model", &request.model);
        query.append_pair("smart_format", "true");
        // Don't let Deepgram use dictations to improve their models.
        query.append_pair("mip_opt_out", "true");
        if let Some(language) = &request.language {
            query.append_pair("language", language);
        }
        if let Some(prompt) = &request.prompt {
            for term in prompt.split(", ").filter(|t| !t.is_empty()) {
                query.append_pair("keyterm", term);
            }
        }
    }
    let http = client
        .post(url)
        .header("Authorization", format!("Token {}", request.api_key))
        .header("Content-Type", "audio/wav")
        .body(wav.to_vec());
    Ok((http, |body, provider| {
        json_text(
            body,
            "/results/channels/0/alternatives/0/transcript",
            provider,
        )
    }))
}

fn json_text(body: &str, pointer: &str, provider: &str) -> Result<String, TranscribeError> {
    let invalid = || TranscribeError::InvalidResponse {
        provider: provider.to_string(),
    };
    let json: serde_json::Value = serde_json::from_str(body).map_err(|_| invalid())?;
    json.pointer(pointer)
        .and_then(|value| value.as_str())
        .map(str::to_string)
        .ok_or_else(invalid)
}

/// Sends a WAV file (or, for `local`, runs it here) and returns the
/// transcript.
pub async fn transcribe(request: &Request, wav: Vec<u8>) -> Result<String, TranscribeError> {
    if let Some(local) = &request.local {
        return transcribe_here(request, local, &wav).await;
    }
    let provider = request.label.clone();
    log::info!(
        "Transcribing {} KiB with {} ({}, language={:?}, vocabulary={})",
        wav.len() / 1024,
        request.label,
        request.model,
        request.language,
        request.prompt.is_some()
    );

    let client = http_client(REQUEST_TIMEOUT).map_err(|_| TranscribeError::Offline {
        provider: provider.clone(),
    })?;
    let (http, extract) = match request.protocol {
        Protocol::OpenAi => openai_request(&client, request, wav),
        Protocol::Google => google_request(&client, request, &wav),
        Protocol::Deepgram => deepgram_request(&client, request, &wav)?,
    };

    let response = http.send().await.map_err(|e| {
        log::warn!("Request to {} failed: {e}", request.label);
        if e.is_timeout() {
            TranscribeError::Timeout {
                provider: provider.clone(),
            }
        } else {
            TranscribeError::Offline {
                provider: provider.clone(),
            }
        }
    })?;

    let status = response.status();
    if !status.is_success() {
        let body = response.text().await.unwrap_or_default();
        log::warn!("{} answered {status}: {body}", request.label);
        return Err(http_error(provider, status.as_u16(), &body));
    }

    let body = response
        .text()
        .await
        .map_err(|_| TranscribeError::InvalidResponse {
            provider: provider.clone(),
        })?;
    let text = extract(&body, &provider).map_err(|_| TranscribeError::InvalidResponse {
        provider: provider.clone(),
    })?;
    Ok(text.trim().to_string())
}

/// What a refused request means.
fn http_error(provider: String, status: u16, body: &str) -> TranscribeError {
    match status {
        401 | 403 => TranscribeError::Unauthorized { provider },
        429 => TranscribeError::RateLimited { provider },
        status => TranscribeError::Rejected {
            provider,
            status,
            message: api_error_message(body),
        },
    }
}

/// OpenAI and Google errors carry `{"error": {"message": ...}}`, Deepgram
/// `{"err_msg": ...}`; anything else is shown as-is, cut short.
pub(crate) fn api_error_message(body: &str) -> String {
    serde_json::from_str::<serde_json::Value>(body)
        .ok()
        .and_then(|json| {
            json.pointer("/error/message")
                .or_else(|| json.pointer("/err_msg"))
                .and_then(|m| m.as_str())
                .map(str::to_string)
        })
        .unwrap_or_else(|| body.chars().take(300).collect())
}

#[cfg(test)]
pub(crate) mod tests {
    use super::*;

    fn settings(provider: &str) -> Settings {
        Settings {
            provider: provider.to_string(),
            ..Settings::default()
        }
    }

    #[test]
    fn hosted_providers_need_a_key() {
        assert_eq!(
            Request::from_settings(&settings("groq")).unwrap_err(),
            TranscribeError::MissingApiKey {
                provider: "Groq".to_string()
            }
        );
    }

    #[test]
    fn custom_provider_works_without_a_key() {
        let request = Request::from_settings(&settings(CUSTOM)).unwrap();
        assert_eq!(
            request.endpoint,
            "http://localhost:8000/v1/audio/transcriptions"
        );
        assert_eq!(request.model, "whisper-1");
    }

    #[test]
    fn google_and_deepgram_have_their_own_endpoints() {
        let mut s = settings("google");
        s.api_keys.insert("google".into(), "goog_key".into());
        let request = Request::from_settings(&s).unwrap();
        assert_eq!(
            request.endpoint,
            "https://generativelanguage.googleapis.com/v1beta/interactions"
        );
        assert_eq!(request.protocol, Protocol::Google);
        assert_eq!(request.model, "gemini-transcribe-1");

        let mut s = settings("deepgram");
        s.api_keys.insert("deepgram".into(), "dg_key".into());
        let request = Request::from_settings(&s).unwrap();
        assert_eq!(request.endpoint, "https://api.deepgram.com/v1/listen");
        assert_eq!(request.protocol, Protocol::Deepgram);
        assert_eq!(request.model, "nova-3");
    }

    #[test]
    fn auto_language_sends_no_hint() {
        let mut s = settings(CUSTOM);
        assert_eq!(Request::from_settings(&s).unwrap().language, None);
        s.language = "fr".into();
        assert_eq!(
            Request::from_settings(&s).unwrap().language.as_deref(),
            Some("fr")
        );
    }

    #[test]
    fn vocabulary_becomes_a_bounded_prompt() {
        assert_eq!(
            vocabulary_prompt("Hembitec, Tauri\n Groq ,"),
            Some("Hembitec, Tauri, Groq".to_string())
        );
        assert_eq!(vocabulary_prompt("  "), None);
        let long = "x".repeat(MAX_PROMPT_CHARS - 2);
        assert_eq!(vocabulary_prompt(&format!("{long}, overflow")), Some(long));
    }

    /// Serves one HTTP response on a local port and hands back the raw
    /// request it received.
    pub(crate) fn one_shot_server(
        status: &str,
        body: &str,
    ) -> (String, std::thread::JoinHandle<String>) {
        use std::io::{Read, Write};
        let response = format!(
            "HTTP/1.1 {status}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
            body.len()
        );
        let listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let base_url = format!("http://{}/v1", listener.local_addr().unwrap());
        let server = std::thread::spawn(move || {
            let (mut stream, _) = listener.accept().unwrap();
            let mut raw = Vec::new();
            let mut buf = [0u8; 8192];
            // Read the headers, then exactly Content-Length bytes of body.
            loop {
                let n = stream.read(&mut buf).unwrap();
                raw.extend_from_slice(&buf[..n]);
                let text = String::from_utf8_lossy(&raw).to_string();
                if let Some(end) = text.find("\r\n\r\n") {
                    let length = text[..end]
                        .lines()
                        .find_map(|l| {
                            l.to_ascii_lowercase()
                                .strip_prefix("content-length:")
                                .map(|v| v.trim().parse::<usize>().unwrap())
                        })
                        .unwrap_or(0);
                    if raw.len() >= end + 4 + length {
                        break;
                    }
                }
                if n == 0 {
                    break;
                }
            }
            stream.write_all(response.as_bytes()).unwrap();
            String::from_utf8_lossy(&raw).to_string()
        });
        (base_url, server)
    }

    fn custom_settings(base_url: String) -> Settings {
        let mut s = settings(CUSTOM);
        s.custom_base_url = base_url;
        s.api_keys.insert(CUSTOM.into(), "sk-test".into());
        s.models.insert(CUSTOM.into(), "whisper-large-v3".into());
        s.language = "fr".into();
        s.vocabulary = "Hablar, Hembitec".into();
        s
    }

    #[test]
    fn sends_an_openai_style_multipart_request() {
        let (base_url, server) = one_shot_server("200 OK", r#"{"text":" Bonjour !"}"#);
        let request = Request::from_settings(&custom_settings(base_url)).unwrap();
        let wav = crate::audio::encode_wav(&[0.0; 1600]);
        let text = tauri::async_runtime::block_on(transcribe(&request, wav)).unwrap();
        assert_eq!(text, "Bonjour !");

        let raw = server.join().unwrap();
        let lower = raw.to_ascii_lowercase();
        assert!(raw.starts_with("POST /v1/audio/transcriptions HTTP/1.1"));
        assert!(lower.contains("authorization: bearer sk-test"));
        assert!(lower.contains("content-type: multipart/form-data; boundary="));
        for (field, value) in [
            ("model", "whisper-large-v3"),
            ("language", "fr"),
            ("prompt", "Hablar, Hembitec"),
            ("response_format", "json"),
        ] {
            assert!(
                raw.contains(&format!("name=\"{field}\"\r\n\r\n{value}\r\n")),
                "missing {field}"
            );
        }
        assert!(raw.contains("name=\"file\"; filename=\"dictation.wav\""));
        assert!(raw.contains("Content-Type: audio/wav"));
    }

    #[test]
    fn google_sends_inline_audio_and_reads_steps() {
        let (base_url, server) = one_shot_server(
            "200 OK",
            r#"{"status":"completed","steps":[{"content":[{"type":"text","text":" Bonjour !"}]}]}"#,
        );
        let mut s = settings("google");
        s.api_keys.insert("google".into(), "goog_key".into());
        s.language = "fr".into();
        s.vocabulary = "Hablar, Hembitec".into();
        let mut request = Request::from_settings(&s).unwrap();
        request.endpoint = format!("{base_url}/interactions");
        let wav = crate::audio::encode_wav(&[0.0; 1600]);
        let text = tauri::async_runtime::block_on(transcribe(&request, wav)).unwrap();
        assert_eq!(text, "Bonjour !");

        let raw = server.join().unwrap();
        let lower = raw.to_ascii_lowercase();
        assert!(raw.starts_with("POST /v1/interactions HTTP/1.1"));
        assert!(lower.contains("x-goog-api-key: goog_key"));
        assert!(raw.contains("\"fr-FR\""));
        assert!(raw.contains("\"custom_vocabulary\":[\"Hablar\",\"Hembitec\"]"));
        assert!(raw.contains("\"mime_type\":\"audio/wav\""));
        assert!(raw.contains("\"data\":\""));
    }

    #[test]
    fn deepgram_sends_raw_wav_and_reads_the_transcript() {
        let (base_url, server) = one_shot_server(
            "200 OK",
            r#"{"results":{"channels":[{"alternatives":[{"transcript":" Bonjour !"}]}]}}"#,
        );
        let mut s = settings("deepgram");
        s.api_keys.insert("deepgram".into(), "dg_key".into());
        s.language = "fr".into();
        s.vocabulary = "Hablar, Hembitec".into();
        let mut request = Request::from_settings(&s).unwrap();
        request.endpoint = format!("{base_url}/listen");
        let wav = crate::audio::encode_wav(&[0.0; 1600]);
        let text = tauri::async_runtime::block_on(transcribe(&request, wav)).unwrap();
        assert_eq!(text, "Bonjour !");

        let raw = server.join().unwrap();
        let lower = raw.to_ascii_lowercase();
        assert!(raw.starts_with(
            "POST /v1/listen?model=nova-3&smart_format=true&mip_opt_out=true&language=fr&keyterm=Hablar&keyterm=Hembitec HTTP/1.1"
        ));
        assert!(lower.contains("authorization: token dg_key"));
        assert!(lower.contains("content-type: audio/wav"));
        assert!(raw.contains("RIFF"));
    }

    #[test]
    fn a_refused_key_is_reported_as_such() {
        let (base_url, server) = one_shot_server(
            "401 Unauthorized",
            r#"{"error":{"message":"Invalid API Key"}}"#,
        );
        let request = Request::from_settings(&custom_settings(base_url)).unwrap();
        let result = tauri::async_runtime::block_on(transcribe(&request, Vec::new()));
        server.join().unwrap();
        assert_eq!(
            result.unwrap_err(),
            TranscribeError::Unauthorized {
                provider: "Custom".to_string()
            }
        );
    }

    fn openai_error(code: &str) -> String {
        format!(
            r#"{{"error":{{"message":"refused","type":"invalid_request_error","code":"{code}"}}}}"#
        )
    }

    #[test]
    fn refused_requests_keep_their_usual_meaning() {
        assert_eq!(
            http_error("Groq".into(), 429, &openai_error("daily_limit")),
            TranscribeError::RateLimited {
                provider: "Groq".into()
            }
        );
        assert_eq!(
            http_error("OpenAI".into(), 401, &openai_error("invalid_token")),
            TranscribeError::Unauthorized {
                provider: "OpenAI".into()
            }
        );
        assert!(matches!(
            http_error("Custom".into(), 402, &openai_error("subscription_required")),
            TranscribeError::Rejected { status: 402, .. }
        ));
        assert!(matches!(
            http_error("Groq".into(), 503, &openai_error("upstream_error")),
            TranscribeError::Rejected { status: 503, .. }
        ));
    }

    #[test]
    fn default_provider_is_listed_first() {
        let listed = all();
        assert_eq!(listed[0].id, DEFAULT_PROVIDER);
        assert_eq!(listed[0].label, "Groq");
    }

    #[test]
    fn only_passing_failures_are_sent_again() {
        let provider = || "Groq".to_string();
        let rejected = |status| TranscribeError::Rejected {
            provider: provider(),
            status,
            message: String::new(),
        };
        assert!(TranscribeError::Offline {
            provider: provider()
        }
        .is_transient());
        assert!(rejected(500).is_transient());
        assert!(rejected(503).is_transient());
        for error in [
            TranscribeError::Timeout {
                provider: provider(),
            },
            rejected(400),
            rejected(413),
            rejected(0),
            TranscribeError::RateLimited {
                provider: provider(),
            },
            TranscribeError::Unauthorized {
                provider: provider(),
            },
            TranscribeError::MissingApiKey {
                provider: provider(),
            },
            TranscribeError::InvalidResponse {
                provider: provider(),
            },
            TranscribeError::UnknownProvider,
            TranscribeError::MissingBaseUrl,
            TranscribeError::ModelMissing {
                provider: provider(),
            },
            TranscribeError::LocalFailed {
                provider: provider(),
                detail: String::new(),
            },
        ] {
            assert!(!error.is_transient(), "{error:?}");
        }
    }

    #[test]
    fn local_needs_its_model_downloaded() {
        let mut s = settings(local::ID);
        s.language = "ja".into();
        assert_eq!(
            Request::from_settings(&s).unwrap_err(),
            TranscribeError::ModelMissing {
                provider: local::LABEL.to_string()
            }
        );
        let listed = all();
        let entry = listed.last().unwrap();
        assert_eq!(entry.id, local::ID);
        assert!(!entry.requires_api_key);
    }

    #[test]
    fn local_failures_are_never_sent_again() {
        let provider = || local::LABEL.to_string();
        for error in [
            TranscribeError::ModelMissing {
                provider: provider(),
            },
            TranscribeError::LocalFailed {
                provider: provider(),
                detail: "out of memory".into(),
            },
        ] {
            assert!(!error.is_transient(), "{error:?}");
            let json = serde_json::to_string(&error).unwrap();
            assert_eq!(
                serde_json::from_str::<TranscribeError>(&json).unwrap(),
                error
            );
        }
        assert_eq!(
            TranscribeError::LocalFailed {
                provider: provider(),
                detail: "out of memory".into()
            }
            .to_string(),
            "Hablar (local) failed: out of memory"
        );
    }

    #[test]
    fn recordings_decode_back_to_samples() {
        let samples: Vec<f32> = (0..1600).map(|i| ((i as f32) * 0.01).sin() * 0.5).collect();
        let decoded = decode_wav(&crate::audio::encode_wav(&samples)).unwrap();
        assert_eq!(decoded.len(), samples.len());
        assert!(decoded
            .iter()
            .zip(&samples)
            .all(|(a, b)| (a - b).abs() < 1e-3));
        assert!(decode_wav(b"not a wav").is_none());
    }

    #[test]
    fn errors_read_back_as_they_were_saved() {
        let error = TranscribeError::Rejected {
            provider: "Groq".into(),
            status: 503,
            message: "refused".into(),
        };
        let json = serde_json::to_string(&error).unwrap();
        assert_eq!(
            serde_json::from_str::<TranscribeError>(&json).unwrap(),
            error
        );
    }

    #[test]
    fn api_errors_surface_the_provider_message() {
        let body = r#"{"error":{"message":"model not found","type":"invalid_request_error"}}"#;
        assert_eq!(api_error_message(body), "model not found");
        assert_eq!(
            api_error_message(r#"{"err_code":"INVALID_AUTH","err_msg":"Invalid token"}"#),
            "Invalid token"
        );
        assert_eq!(api_error_message("Bad Gateway"), "Bad Gateway");
    }
}
