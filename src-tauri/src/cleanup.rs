//! The optional language model that tidies a transcript before it is
//! delivered: filler words out, punctuation and casing fixed, spelling
//! mistakes that the speech model made undone. Off until it is set up in
//! Settings. A failure never costs a dictation: the raw transcript is used
//! and the pill says so.

use crate::settings::{Cleanup, Settings, DEFAULT_CLEANUP_PROMPT};
use serde::{Deserialize, Serialize};
use std::time::Duration;

/// A chat request is small; most of the wait is the model thinking. Kept
/// short enough that a dictation is never held up for long.
const TIMEOUT: Duration = Duration::from_secs(30);
/// The longest transcript worth sending through a chat model in one go.
const MAX_CHARS: usize = 24_000;

#[derive(Serialize)]
struct ChatRequest<'a> {
    model: &'a str,
    messages: [Message<'a>; 2],
    temperature: f32,
}

#[derive(Serialize)]
struct Message<'a> {
    role: &'a str,
    content: &'a str,
}

#[derive(Deserialize)]
struct ChatResponse {
    choices: Vec<Choice>,
}

#[derive(Deserialize)]
struct Choice {
    message: Option<Reply>,
}

#[derive(Deserialize)]
struct Reply {
    content: Option<String>,
}

/// Tidies `text`, when cleanup is on. `None` when it is off, the text is
/// empty, or the dictation is too long to be worth a second round trip.
pub async fn tidy(settings: &Settings, text: &str) -> Result<Option<String>, String> {
    if !settings.cleanup.enabled || !needs_cleanup(text) {
        return Ok(None);
    }
    let key = api_key(&settings.cleanup, settings);
    run(&settings.cleanup, text, key).await.map(Some)
}

/// What Settings' *Test* button asks: does this setup clean this sentence?
pub async fn test(cleanup: &Cleanup, settings: &Settings) -> Result<String, String> {
    let sample = "um, so like, this is a test, you know?";
    let key = api_key(cleanup, settings);
    run(cleanup, sample, key).await
}

/// The key a cleanup request uses: its own, or the Groq one when it points
/// at Groq and none is set. Another service never gets the Groq key.
fn api_key<'a>(cleanup: &'a Cleanup, settings: &'a Settings) -> &'a str {
    let own = cleanup.api_key.trim();
    if !own.is_empty() {
        return own;
    }
    if on_groq(&cleanup.base_url) {
        return settings
            .api_keys
            .get("groq")
            .map(|key| key.trim())
            .unwrap_or("");
    }
    ""
}

/// Whether `base_url` is Groq's own endpoint, not a lookalike such as
/// `api.groq.com.example`.
fn on_groq(base_url: &str) -> bool {
    let url = base_url.trim().trim_end_matches('/');
    url == "https://api.groq.com"
        || url.starts_with("https://api.groq.com/")
        || url.starts_with("https://api.groq.com:")
}

/// Whether a transcript is worth the round trip. Silence is dropped before
/// this point, and a single word rarely has anything to tidy.
fn needs_cleanup(text: &str) -> bool {
    let trimmed = text.trim();
    let words = trimmed.split_whitespace().count();
    words > 1 && trimmed.chars().count() <= MAX_CHARS
}

async fn run(cleanup: &Cleanup, text: &str, key: &str) -> Result<String, String> {
    let key = key.trim();
    if key.is_empty() {
        return Err("no API key for the cleanup model".to_string());
    }
    let base_url = cleanup.base_url.trim().trim_end_matches('/');
    if base_url.is_empty() {
        return Err("no address for the cleanup model".to_string());
    }
    let model = cleanup.model.trim();
    if model.is_empty() {
        return Err("no cleanup model name".to_string());
    }
    let prompt = match cleanup.prompt.trim() {
        "" => DEFAULT_CLEANUP_PROMPT,
        prompt => prompt,
    };
    let endpoint = format!("{base_url}/chat/completions");
    let body = ChatRequest {
        model,
        messages: [
            Message {
                role: "system",
                content: prompt,
            },
            Message {
                role: "user",
                content: text,
            },
        ],
        temperature: 0.0,
    };

    log::info!(
        "Cleaning up {} characters with {} ({})",
        text.chars().count(),
        cleanup.model.trim(),
        base_url
    );
    let client = crate::providers::http_client(TIMEOUT)
        .map_err(|e| format!("no HTTP client for the cleanup model: {e}"))?;
    let response = client
        .post(&endpoint)
        .bearer_auth(key)
        .json(&body)
        .send()
        .await
        .map_err(|e| {
            if e.is_timeout() {
                "the cleanup model did not answer in time".to_string()
            } else {
                format!("could not reach the cleanup model: {e}")
            }
        })?;
    let status = response.status();
    if !status.is_success() {
        let detail = response
            .text()
            .await
            .unwrap_or_default()
            .chars()
            .take(200)
            .collect::<String>();
        return Err(format!(
            "the cleanup model answered HTTP {}: {}",
            status.as_u16(),
            detail.trim()
        ));
    }
    let answer: ChatResponse = response
        .json()
        .await
        .map_err(|e| format!("the cleanup model returned an unexpected answer: {e}"))?;
    let cleaned = answer
        .choices
        .into_iter()
        .find_map(|choice| choice.message.and_then(|reply| reply.content))
        .unwrap_or_default();
    let cleaned = cleaned.trim();
    if cleaned.is_empty() {
        return Err("the cleanup model returned no text".to_string());
    }
    // A chat model that adds an explanation, or starts answering, would
    // otherwise type a lot of text: keep the raw one in that case.
    let cap = text.chars().count() * 4 + 400;
    if cleaned.chars().count() > cap.max(800) {
        return Err("the cleanup model answered at length instead of tidying".to_string());
    }
    Ok(cleaned.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::providers::tests::one_shot_server;

    fn cleanup(base_url: String) -> Cleanup {
        Cleanup {
            enabled: true,
            base_url,
            model: "gpt-4o-mini".to_string(),
            prompt: String::new(),
            api_key: "sk_test".to_string(),
        }
    }

    fn run_once(status: &str, body: &str) -> Result<String, String> {
        let (base_url, server) = one_shot_server(status, body);
        let result = tauri::async_runtime::block_on(run(
            &cleanup(format!("{base_url}/v1")),
            "hello there",
            "sk_test",
        ));
        server.join().unwrap();
        result
    }

    #[test]
    fn a_tidied_transcript_comes_back() {
        let result = run_once(
            "200 OK",
            r#"{"choices":[{"message":{"role":"assistant","content":"Hello there."}}]}"#,
        );
        assert_eq!(result.as_deref(), Ok("Hello there."));
    }

    #[test]
    fn a_refusal_keeps_the_raw_transcript() {
        assert!(run_once("401 Unauthorized", "{}").is_err());
    }

    #[test]
    fn an_empty_answer_is_a_failure() {
        assert!(run_once("200 OK", r#"{"choices":[{"message":{"content":"  "}}]}"#).is_err());
        assert!(run_once("200 OK", r#"{"choices":[]}"#).is_err());
    }

    #[test]
    fn an_answer_that_is_not_a_cleanup_is_a_failure() {
        let long = "word ".repeat(2000);
        let body = serde_json::json!({
            "choices": [{ "message": { "content": long } }]
        })
        .to_string();
        assert!(run_once("200 OK", &body).is_err());
    }

    #[test]
    fn cleanup_is_off_until_it_is_on() {
        let settings = Settings::default();
        assert_eq!(
            tauri::async_runtime::block_on(tidy(&settings, "Hello there.")).unwrap(),
            None
        );
    }

    #[test]
    fn the_groq_key_serves_a_groq_cleanup() {
        let mut settings = Settings::default();
        settings.api_keys.insert("groq".into(), "gsk_speech".into());
        let mut cleanup = settings.cleanup.clone();
        cleanup.base_url = "https://api.groq.com/openai/v1".into();
        assert_eq!(api_key(&cleanup, &settings), "gsk_speech");
        // A key of its own wins.
        cleanup.api_key = "sk_own".into();
        assert_eq!(api_key(&cleanup, &settings), "sk_own");
    }

    #[test]
    fn another_service_never_gets_the_groq_key() {
        let mut settings = Settings::default();
        settings.api_keys.insert("groq".into(), "gsk_speech".into());
        let mut cleanup = settings.cleanup.clone();
        cleanup.base_url = "https://api.example.com/v1".into();
        assert_eq!(api_key(&cleanup, &settings), "");
        cleanup.base_url = "https://api.groq.com.example/v1".into();
        assert_eq!(api_key(&cleanup, &settings), "");
    }

    #[test]
    fn a_single_word_is_not_worth_a_round_trip() {
        let mut settings = Settings::default();
        settings.cleanup.enabled = true;
        settings.cleanup.api_key = "sk_test".to_string();
        assert_eq!(
            tauri::async_runtime::block_on(tidy(&settings, "yes")).unwrap(),
            None
        );
    }
}
