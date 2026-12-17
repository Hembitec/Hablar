//! Just enough of the GGUF header to show a model found on this computer:
//! its name, its architecture and the languages it knows. The engine itself
//! reads the file; nothing here validates the weights.

use std::fs::File;
use std::io::{self, BufReader, Read};
use std::path::Path;

/// A string longer than this is not part of a model header this app needs.
const MAX_STRING: u64 = 16 * 1024 * 1024;
/// More keys than any speech model has; a guard against a wrong file.
const MAX_KEYS: u64 = 100_000;

#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct Info {
    pub name: Option<String>,
    pub architecture: Option<String>,
    pub languages: Option<Vec<String>>,
}

/// Reads the metadata at the start of a `.gguf` file. The file may be large:
/// only the header is touched.
pub fn inspect(path: &Path) -> Result<Info, String> {
    let file = File::open(path).map_err(|e| format!("could not open the model: {e}"))?;
    let mut reader = BufReader::new(file);
    let mut magic = [0u8; 4];
    reader
        .read_exact(&mut magic)
        .map_err(|e| format!("could not read the model: {e}"))?;
    if &magic != b"GGUF" {
        return Err("this file is not a GGUF model".to_string());
    }
    let version = read_u32(&mut reader)?;
    if !(2..=3).contains(&version) {
        return Err(format!("GGUF version {version} is not supported"));
    }
    let _tensors = read_u64(&mut reader)?;
    let keys = read_u64(&mut reader)?;
    if keys > MAX_KEYS {
        return Err("this file does not look like a GGUF model".to_string());
    }

    let mut info = Info::default();
    for _ in 0..keys {
        let key = read_string(&mut reader)?;
        let kind = read_u32(&mut reader)?;
        let value = read_value(&mut reader, kind)?;
        match key.as_str() {
            "general.name" => {
                if let Value::String(text) = value {
                    info.name = Some(text);
                }
            }
            "general.architecture" => {
                if let Value::String(text) = value {
                    info.architecture = Some(text);
                }
            }
            "general.languages" => {
                if let Value::Strings(languages) = value {
                    info.languages = Some(languages);
                }
            }
            _ => {}
        }
    }
    Ok(info)
}

enum Value {
    String(String),
    Strings(Vec<String>),
    Other,
}

fn read_exact(reader: &mut impl Read, bytes: &mut [u8]) -> Result<(), String> {
    reader
        .read_exact(bytes)
        .map_err(|e| format!("the model header is cut short: {e}"))
}

fn read_u32(reader: &mut impl Read) -> Result<u32, String> {
    let mut bytes = [0u8; 4];
    read_exact(reader, &mut bytes)?;
    Ok(u32::from_le_bytes(bytes))
}

fn read_u64(reader: &mut impl Read) -> Result<u64, String> {
    let mut bytes = [0u8; 8];
    read_exact(reader, &mut bytes)?;
    Ok(u64::from_le_bytes(bytes))
}

fn read_string(reader: &mut impl Read) -> Result<String, String> {
    let length = read_u64(reader)?;
    if length > MAX_STRING {
        return Err("the model header has an implausible string".to_string());
    }
    let mut bytes = vec![0u8; length as usize];
    read_exact(reader, &mut bytes)?;
    String::from_utf8(bytes).map_err(|_| "the model header has text that isn't UTF-8".to_string())
}

/// The number of bytes of one value of `kind`, when it has a fixed size.
fn fixed_size(kind: u32) -> Option<u64> {
    match kind {
        0 | 1 | 7 => Some(1),
        2 | 3 => Some(2),
        4 | 5 | 6 => Some(4),
        10 | 11 | 12 => Some(8),
        _ => None,
    }
}

fn skip(reader: &mut impl Read, bytes: u64) -> Result<(), String> {
    io::copy(&mut reader.take(bytes), &mut io::sink())
        .map(|_| ())
        .map_err(|e| format!("the model header is cut short: {e}"))
}

fn read_value(reader: &mut impl Read, kind: u32) -> Result<Value, String> {
    if let Some(size) = fixed_size(kind) {
        skip(reader, size)?;
        return Ok(Value::Other);
    }
    match kind {
        // string
        8 => Ok(Value::String(read_string(reader)?)),
        // array: an element type, a count, then the elements
        9 => {
            let element = read_u32(reader)?;
            let count = read_u64(reader)?;
            if element == 8 {
                let take = count.min(64);
                let mut values = Vec::with_capacity(take as usize);
                for _ in 0..take {
                    values.push(read_string(reader)?);
                }
                for _ in take..count {
                    read_string(reader)?;
                }
                return Ok(Value::Strings(values));
            }
            let size = fixed_size(element)
                .ok_or_else(|| "the model header has an unsupported metadata type".to_string())?;
            skip(
                reader,
                size.checked_mul(count)
                    .ok_or_else(|| "the model header is implausible".to_string())?,
            )?;
            Ok(Value::Other)
        }
        other => Err(format!(
            "the model header has an unsupported metadata type ({other})"
        )),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;
    use std::io::Write;
    use std::path::PathBuf;

    fn scratch(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("hablar-gguf-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        dir.join("model.gguf")
    }

    fn put_u32(out: &mut Vec<u8>, value: u32) {
        out.extend_from_slice(&value.to_le_bytes());
    }

    fn put_u64(out: &mut Vec<u8>, value: u64) {
        out.extend_from_slice(&value.to_le_bytes());
    }

    fn put_string(out: &mut Vec<u8>, text: &str) {
        put_u64(out, text.len() as u64);
        out.extend_from_slice(text.as_bytes());
    }

    fn put_key(out: &mut Vec<u8>, key: &str, kind: u32) {
        put_string(out, key);
        put_u32(out, kind);
    }

    fn header(keys: u64) -> Vec<u8> {
        let mut out = Vec::new();
        out.extend_from_slice(b"GGUF");
        put_u32(&mut out, 3);
        put_u64(&mut out, 0);
        put_u64(&mut out, keys);
        out
    }

    fn write(path: &Path, bytes: &[u8]) {
        let mut file = fs::File::create(path).unwrap();
        file.write_all(bytes).unwrap();
    }

    #[test]
    fn a_model_header_gives_its_name_languages_and_architecture() {
        let path = scratch("header");
        let mut out = header(5);
        put_key(&mut out, "general.architecture", 8);
        put_string(&mut out, "parakeet");
        put_key(&mut out, "general.name", 8);
        put_string(&mut out, "Parakeet Unified EN 0.6B");
        put_key(&mut out, "general.languages", 9);
        put_u32(&mut out, 8); // array of strings
        put_u64(&mut out, 2);
        put_string(&mut out, "en");
        put_string(&mut out, "fr");
        // A large fixed-size array, to be skipped.
        put_key(&mut out, "tokenizer.ggml.scores", 9);
        put_u32(&mut out, 6); // f32
        put_u64(&mut out, 100_000);
        out.extend(std::iter::repeat_n(0u8, 4 * 100_000));
        // A string array larger than the app reads.
        put_key(&mut out, "tokenizer.ggml.tokens", 9);
        put_u32(&mut out, 8);
        put_u64(&mut out, 3);
        put_string(&mut out, "a");
        put_string(&mut out, "b");
        put_string(&mut out, "c");
        write(&path, &out);

        let info = inspect(&path).unwrap();
        assert_eq!(info.name.as_deref(), Some("Parakeet Unified EN 0.6B"));
        assert_eq!(info.architecture.as_deref(), Some("parakeet"));
        assert_eq!(
            info.languages,
            Some(vec!["en".to_string(), "fr".to_string()])
        );
        fs::remove_dir_all(path.parent().unwrap()).unwrap();
    }

    #[test]
    fn a_file_that_is_not_gguf_is_refused() {
        let path = scratch("nope");
        write(&path, b"not a model");
        assert!(inspect(&path).is_err());
        fs::remove_dir_all(path.parent().unwrap()).unwrap();
    }

    #[test]
    fn a_cut_short_header_is_refused() {
        let path = scratch("cut");
        let mut out = header(1);
        put_key(&mut out, "general.name", 8);
        put_u64(&mut out, 8);
        out.extend_from_slice(b"only");
        write(&path, &out);
        assert!(inspect(&path).is_err());
        fs::remove_dir_all(path.parent().unwrap()).unwrap();
    }

    #[test]
    fn a_missing_file_is_refused() {
        assert!(inspect(Path::new("no/such/model.gguf")).is_err());
    }
}
