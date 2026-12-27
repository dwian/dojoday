//! Encryption of sync log files and key management (docs/Technik/Sicherheit.md).
//!
//! Only established algorithms from the RustCrypto project, no custom cryptography:
//! - XChaCha20-Poly1305 (`chacha20poly1305`): authenticated encryption with a 192-bit nonce
//!   that may be chosen at random,
//! - Argon2id (`argon2`, RFC 9106): key derivation from the password,
//! - random numbers from the operating system (`getrandom`),
//! - keys are overwritten in memory when dropped (`zeroize`).
//!
//! Key model: a random data key encrypts the log files. The key file in the cloud storage holds
//! the data key twice, encrypted with a password-derived key and with the recovery key.

use argon2::{Algorithm, Argon2, Params, Version};
use chacha20poly1305::aead::{Aead, Payload};
use chacha20poly1305::{Key, KeyInit, XChaCha20Poly1305, XNonce};
use data_encoding::{BASE32_NOPAD, BASE64};
use serde::{Deserialize, Serialize};
use unicode_normalization::UnicodeNormalization;
use zeroize::Zeroizing;

/// Length of all keys in bytes (256 bits).
pub const KEY_LEN: usize = 32;
const NONCE_LEN: usize = 24;
const SALT_LEN: usize = 16;

/// Format version of encrypted log files (first byte of each file).
const LOG_FORMAT_V1: u8 = 1;
const KEYFILE_FORMAT_V1: u32 = 1;

/// Purpose binding: a value encrypted for one purpose cannot be passed off as another, because
/// the purpose is authenticated as associated data.
const AAD_LOG: &[u8] = b"dojoday/log/v1";
const AAD_WRAP_PASSWORD: &[u8] = b"dojoday/keyfile/v1/password";
const AAD_WRAP_RECOVERY: &[u8] = b"dojoday/keyfile/v1/recovery";

pub type SecretKey = Zeroizing<[u8; KEY_LEN]>;

#[derive(Debug, thiserror::Error, PartialEq, Eq)]
pub enum CryptoError {
    #[error("system random source unavailable")]
    Random,
    /// Wrong key, wrong password or tampered data. Deliberately not distinguished, to give
    /// attackers no hints.
    #[error("decryption failed")]
    Decrypt,
    #[error("unknown or damaged format")]
    Format,
    #[error("invalid recovery key")]
    RecoveryKeyFormat,
    #[error("invalid Argon2 parameters")]
    Params,
}

type Result<T> = std::result::Result<T, CryptoError>;

fn random_bytes<const N: usize>() -> Result<[u8; N]> {
    let mut buf = [0u8; N];
    getrandom::fill(&mut buf).map_err(|_| CryptoError::Random)?;
    Ok(buf)
}

/// New random key (data key or recovery key).
pub fn generate_key() -> Result<SecretKey> {
    Ok(Zeroizing::new(random_bytes::<KEY_LEN>()?))
}

/// XChaCha20-Poly1305. Output: nonce (24 bytes) + ciphertext with tag.
fn seal(key: &[u8; KEY_LEN], plaintext: &[u8], aad: &[u8]) -> Result<Vec<u8>> {
    let cipher = XChaCha20Poly1305::new(&Key::from(*key));
    let nonce = random_bytes::<NONCE_LEN>()?;
    let ct = cipher
        .encrypt(
            &XNonce::from(nonce),
            Payload {
                msg: plaintext,
                aad,
            },
        )
        .map_err(|_| CryptoError::Format)?;
    let mut out = Vec::with_capacity(NONCE_LEN + ct.len());
    out.extend_from_slice(&nonce);
    out.extend_from_slice(&ct);
    Ok(out)
}

fn open(key: &[u8; KEY_LEN], sealed: &[u8], aad: &[u8]) -> Result<Vec<u8>> {
    if sealed.len() < NONCE_LEN {
        return Err(CryptoError::Format);
    }
    let (nonce, ct) = sealed.split_at(NONCE_LEN);
    let nonce: [u8; NONCE_LEN] = nonce.try_into().map_err(|_| CryptoError::Format)?;
    let cipher = XChaCha20Poly1305::new(&Key::from(*key));
    cipher
        .decrypt(&XNonce::from(nonce), Payload { msg: ct, aad })
        .map_err(|_| CryptoError::Decrypt)
}

// ── Log files ─────────────────────────────────────────────────────────────────

/// Associated data of a log file: format version, purpose and the binding supplied by the caller
/// (the file path, which contains the device ID). Content renamed on the server or moved to
/// another device's name therefore cannot be decrypted.
fn log_aad(binding: &str) -> Vec<u8> {
    let mut aad = vec![LOG_FORMAT_V1];
    aad.extend_from_slice(AAD_LOG);
    aad.push(0);
    aad.extend_from_slice(binding.as_bytes());
    aad
}

/// Layout: version (1 byte), nonce, ciphertext.
pub fn encrypt_log(data_key: &[u8; KEY_LEN], plaintext: &[u8], binding: &str) -> Result<Vec<u8>> {
    let mut out = vec![LOG_FORMAT_V1];
    out.extend(seal(data_key, plaintext, &log_aad(binding))?);
    Ok(out)
}

pub fn decrypt_log(data_key: &[u8; KEY_LEN], file: &[u8], binding: &str) -> Result<Vec<u8>> {
    match file.split_first() {
        Some((&LOG_FORMAT_V1, rest)) => open(data_key, rest, &log_aad(binding)),
        _ => Err(CryptoError::Format),
    }
}

// ── Backup files ──────────────────────────────────────────────────────────────

const BACKUP_FORMAT_V1: u8 = 1;
const AAD_BACKUP: &[u8] = b"dojoday/backup/v1";
/// Version, three u32 Argon2id parameters, salt
const BACKUP_HEADER_LEN: usize = 1 + 3 * 4 + SALT_LEN;

fn backup_header(kdf: KdfParams, salt: &[u8; SALT_LEN]) -> Vec<u8> {
    let mut header = Vec::with_capacity(BACKUP_HEADER_LEN);
    header.push(BACKUP_FORMAT_V1);
    for n in [kdf.m_kib, kdf.t, kdf.p] {
        header.extend_from_slice(&n.to_le_bytes());
    }
    header.extend_from_slice(salt);
    header
}

/// The header is authenticated, so changed Argon2id parameters or salt make decryption fail.
fn backup_aad(header: &[u8]) -> Vec<u8> {
    [header, AAD_BACKUP].concat()
}

/// Backup files must open after a complete data loss, so the key comes from the backup password
/// alone: Argon2id with a fresh salt per file. Not bound to the file name, because exported
/// backups may be renamed.
/// Layout: header (version, Argon2id parameters, salt), nonce, ciphertext.
pub fn encrypt_backup(plaintext: &[u8], password: &str, kdf: KdfParams) -> Result<Vec<u8>> {
    let salt = random_bytes::<SALT_LEN>()?;
    let key = derive_password_key(password, &salt, kdf)?;
    let header = backup_header(kdf, &salt);
    let mut out = header.clone();
    out.extend(seal(&key, plaintext, &backup_aad(&header))?);
    Ok(out)
}

/// Rejects excessive Argon2id parameters before deriving, like `unlock_with_password`.
pub fn decrypt_backup(file: &[u8], password: &str) -> Result<Vec<u8>> {
    if file.len() < BACKUP_HEADER_LEN || file[0] != BACKUP_FORMAT_V1 {
        return Err(CryptoError::Format);
    }
    let (header, sealed) = file.split_at(BACKUP_HEADER_LEN);
    let u32_at =
        |i: usize| u32::from_le_bytes([header[i], header[i + 1], header[i + 2], header[i + 3]]);
    let kdf = KdfParams {
        m_kib: u32_at(1),
        t: u32_at(5),
        p: u32_at(9),
    };
    if !kdf.within_limits() {
        return Err(CryptoError::Params);
    }
    let key = derive_password_key(password, &header[13..], kdf)?;
    open(&key, sealed, &backup_aad(header))
}

// ── Key file ──────────────────────────────────────────────────────────────────

/// Argon2id parameters. Stored in the key file so they can be raised later without making
/// older key files unreadable.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub struct KdfParams {
    /// Memory in KiB
    pub m_kib: u32,
    /// Iterations
    pub t: u32,
    /// Parallelism
    pub p: u32,
}

impl KdfParams {
    /// RFC 9106, section 4, second recommendation: 64 MiB, 3 iterations. Parallelism 1 because
    /// the library does not compute in parallel without an extra feature.
    pub const RECOMMENDED: Self = KdfParams {
        m_kib: 64 * 1024,
        t: 3,
        p: 1,
    };

    /// Upper bounds for parameters read from a key file. The key file comes from the server,
    /// which could otherwise demand enough memory to crash the app when joining.
    /// 256 MiB leaves room for raising RECOMMENDED later and still fits on phones.
    const MAX: Self = KdfParams {
        m_kib: 256 * 1024,
        t: 10,
        p: 4,
    };

    fn within_limits(&self) -> bool {
        self.m_kib <= Self::MAX.m_kib && self.t <= Self::MAX.t && self.p <= Self::MAX.p
    }
}

/// Content of the key file in the cloud storage. Contains no plaintext keys.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct KeyFile {
    pub v: u32,
    pub kdf: KdfParams,
    /// Argon2id salt, Base64
    pub salt: String,
    /// Data key encrypted with the password key, Base64
    pub by_password: String,
    /// Data key encrypted with the recovery key, Base64
    pub by_recovery: String,
}

/// Derives a key from the password. The password is normalized to Unicode NFC first so it gives
/// the same bytes on every device.
fn derive_password_key(password: &str, salt: &[u8], kdf: KdfParams) -> Result<SecretKey> {
    let params =
        Params::new(kdf.m_kib, kdf.t, kdf.p, Some(KEY_LEN)).map_err(|_| CryptoError::Params)?;
    let normalized = Zeroizing::new(password.nfc().collect::<String>());
    let mut out = Zeroizing::new([0u8; KEY_LEN]);
    Argon2::new(Algorithm::Argon2id, Version::V0x13, params)
        .hash_password_into(normalized.as_bytes(), salt, out.as_mut())
        .map_err(|_| CryptoError::Params)?;
    Ok(out)
}

fn to_key(bytes: Vec<u8>) -> Result<SecretKey> {
    let bytes = Zeroizing::new(bytes);
    let arr: [u8; KEY_LEN] = bytes
        .as_slice()
        .try_into()
        .map_err(|_| CryptoError::Format)?;
    Ok(Zeroizing::new(arr))
}

fn b64_decode(s: &str) -> Result<Vec<u8>> {
    BASE64.decode(s.as_bytes()).map_err(|_| CryptoError::Format)
}

pub fn create_key_file(
    data_key: &[u8; KEY_LEN],
    password: &str,
    recovery_key: &[u8; KEY_LEN],
    kdf: KdfParams,
) -> Result<KeyFile> {
    let salt = random_bytes::<SALT_LEN>()?;
    let pw_key = derive_password_key(password, &salt, kdf)?;
    Ok(KeyFile {
        v: KEYFILE_FORMAT_V1,
        kdf,
        salt: BASE64.encode(&salt),
        by_password: BASE64.encode(&seal(&pw_key, data_key, AAD_WRAP_PASSWORD)?),
        by_recovery: BASE64.encode(&seal(recovery_key, data_key, AAD_WRAP_RECOVERY)?),
    })
}

/// Checks format version and KDF limits of a key file before any key derivation.
fn check_key_file(kf: &KeyFile) -> Result<()> {
    if kf.v != KEYFILE_FORMAT_V1 {
        return Err(CryptoError::Format);
    }
    if !kf.kdf.within_limits() {
        return Err(CryptoError::Params);
    }
    Ok(())
}

/// Decrypts the data key with the password.
pub fn unlock_with_password(kf: &KeyFile, password: &str) -> Result<SecretKey> {
    check_key_file(kf)?;
    let pw_key = derive_password_key(password, &b64_decode(&kf.salt)?, kf.kdf)?;
    to_key(open(
        &pw_key,
        &b64_decode(&kf.by_password)?,
        AAD_WRAP_PASSWORD,
    )?)
}

/// Decrypts the data key with the recovery key.
pub fn unlock_with_recovery(kf: &KeyFile, recovery_key: &[u8; KEY_LEN]) -> Result<SecretKey> {
    check_key_file(kf)?;
    to_key(open(
        recovery_key,
        &b64_decode(&kf.by_recovery)?,
        AAD_WRAP_RECOVERY,
    )?)
}

/// New password: only the password entry is re-encrypted, with a new salt. Log files stay
/// unchanged. Not yet connected to the UI.
#[allow(dead_code)]
pub fn change_password(
    kf: &KeyFile,
    data_key: &[u8; KEY_LEN],
    new_password: &str,
    kdf: KdfParams,
) -> Result<KeyFile> {
    check_key_file(kf)?;
    let salt = random_bytes::<SALT_LEN>()?;
    let pw_key = derive_password_key(new_password, &salt, kdf)?;
    Ok(KeyFile {
        kdf,
        salt: BASE64.encode(&salt),
        by_password: BASE64.encode(&seal(&pw_key, data_key, AAD_WRAP_PASSWORD)?),
        ..kf.clone()
    })
}

// ── Recovery key as text ──────────────────────────────────────────────────────

/// Text form: Base32 (A–Z, 2–7) in groups of four, e.g. `K7QF-2MXA-…` (13 groups). Base32
/// avoids easily confused characters like 0/O and 1/l.
pub fn format_recovery_key(key: &[u8; KEY_LEN]) -> String {
    let encoded = BASE32_NOPAD.encode(key);
    encoded
        .as_bytes()
        .chunks(4)
        .map(|c| std::str::from_utf8(c).expect("Base32 is ASCII"))
        .collect::<Vec<_>>()
        .join("-")
}

/// Parses the text form; case, hyphens and spaces do not matter.
pub fn parse_recovery_key(text: &str) -> Result<SecretKey> {
    let cleaned = Zeroizing::new(
        text.chars()
            .filter(|c| !c.is_whitespace() && *c != '-')
            .flat_map(char::to_uppercase)
            .collect::<String>(),
    );
    let bytes = BASE32_NOPAD
        .decode(cleaned.as_bytes())
        .map_err(|_| CryptoError::RecoveryKeyFormat)?;
    to_key(bytes).map_err(|_| CryptoError::RecoveryKeyFormat)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Small parameters so tests run fast. Tests only.
    const FAST: KdfParams = KdfParams {
        m_kib: 8,
        t: 1,
        p: 1,
    };

    #[test]
    fn backup_round_trip() {
        let file = encrypt_backup(b"{\"events\":[]}", "backup password", FAST).unwrap();
        assert_eq!(file[0], BACKUP_FORMAT_V1);
        assert_eq!(
            decrypt_backup(&file, "backup password").unwrap(),
            b"{\"events\":[]}"
        );
    }

    #[test]
    fn backup_rejects_wrong_password() {
        let file = encrypt_backup(b"data", "right", FAST).unwrap();
        assert_eq!(decrypt_backup(&file, "wrong"), Err(CryptoError::Decrypt));
    }

    #[test]
    fn backup_rejects_changed_header_and_content() {
        let file = encrypt_backup(b"data", "pw", FAST).unwrap();
        let mut changed_salt = file.clone();
        changed_salt[BACKUP_HEADER_LEN - 1] ^= 1;
        assert_eq!(
            decrypt_backup(&changed_salt, "pw"),
            Err(CryptoError::Decrypt)
        );
        let mut changed_content = file.clone();
        *changed_content.last_mut().unwrap() ^= 1;
        assert_eq!(
            decrypt_backup(&changed_content, "pw"),
            Err(CryptoError::Decrypt)
        );
    }

    #[test]
    fn backup_rejects_excessive_parameters_and_unknown_format() {
        let file = encrypt_backup(b"data", "pw", FAST).unwrap();
        let mut huge = file.clone();
        huge[1..5].copy_from_slice(&(1024 * 1024u32).to_le_bytes());
        assert_eq!(decrypt_backup(&huge, "pw"), Err(CryptoError::Params));
        let mut unknown = file.clone();
        unknown[0] = 99;
        assert_eq!(decrypt_backup(&unknown, "pw"), Err(CryptoError::Format));
        assert_eq!(decrypt_backup(&file[..10], "pw"), Err(CryptoError::Format));
    }

    #[test]
    fn log_file_round_trip() {
        let key = generate_key().unwrap();
        let file = encrypt_log(&key, b"{\"quest\":1}", "geraet-a/000001").unwrap();
        assert_eq!(file[0], LOG_FORMAT_V1);
        assert_eq!(
            decrypt_log(&key, &file, "geraet-a/000001").unwrap(),
            b"{\"quest\":1}"
        );
    }

    #[test]
    fn log_file_contains_no_plaintext() {
        let key = generate_key().unwrap();
        let file = encrypt_log(&key, b"Steuererklaerung", "a/1").unwrap();
        assert!(!file.windows(6).any(|w| w == b"Steuer"));
    }

    #[test]
    fn same_content_gives_different_files() {
        let key = generate_key().unwrap();
        assert_ne!(
            encrypt_log(&key, b"x", "a/1").unwrap(),
            encrypt_log(&key, b"x", "a/1").unwrap()
        );
    }

    #[test]
    fn wrong_key_is_rejected() {
        let file = encrypt_log(&generate_key().unwrap(), b"x", "a/1").unwrap();
        assert_eq!(
            decrypt_log(&generate_key().unwrap(), &file, "a/1"),
            Err(CryptoError::Decrypt)
        );
    }

    #[test]
    fn modified_file_is_rejected() {
        let key = generate_key().unwrap();
        let mut file = encrypt_log(&key, b"Inhalt", "a/1").unwrap();
        let last = file.len() - 1;
        file[last] ^= 1;
        assert_eq!(decrypt_log(&key, &file, "a/1"), Err(CryptoError::Decrypt));
    }

    #[test]
    fn renamed_or_substituted_file_is_rejected() {
        let key = generate_key().unwrap();
        let file = encrypt_log(&key, b"x", "geraet-a/000001").unwrap();
        assert_eq!(
            decrypt_log(&key, &file, "geraet-a/000002"),
            Err(CryptoError::Decrypt)
        );
        assert_eq!(
            decrypt_log(&key, &file, "geraet-b/000001"),
            Err(CryptoError::Decrypt)
        );
    }

    #[test]
    fn unknown_format_version_is_rejected() {
        let key = generate_key().unwrap();
        let mut file = encrypt_log(&key, b"x", "a/1").unwrap();
        file[0] = 99;
        assert_eq!(decrypt_log(&key, &file, "a/1"), Err(CryptoError::Format));
        assert_eq!(decrypt_log(&key, &[], "a/1"), Err(CryptoError::Format));
        assert_eq!(
            decrypt_log(&key, &[LOG_FORMAT_V1, 1, 2], "a/1"),
            Err(CryptoError::Format)
        );
    }

    #[test]
    fn key_file_with_password_and_recovery() {
        let data = generate_key().unwrap();
        let recovery = generate_key().unwrap();
        let kf = create_key_file(&data, "geheim", &recovery, FAST).unwrap();
        assert_eq!(*unlock_with_password(&kf, "geheim").unwrap(), *data);
        assert_eq!(*unlock_with_recovery(&kf, &recovery).unwrap(), *data);
    }

    #[test]
    fn key_file_does_not_contain_data_key_in_plaintext() {
        let data = generate_key().unwrap();
        let kf = create_key_file(&data, "geheim", &generate_key().unwrap(), FAST).unwrap();
        let json = serde_json::to_string(&kf).unwrap();
        assert!(!json.contains(&BASE64.encode(data.as_ref())));
    }

    #[test]
    fn wrong_password_and_wrong_recovery_key() {
        let data = generate_key().unwrap();
        let kf = create_key_file(&data, "geheim", &generate_key().unwrap(), FAST).unwrap();
        assert_eq!(
            unlock_with_password(&kf, "falsch"),
            Err(CryptoError::Decrypt)
        );
        assert_eq!(
            unlock_with_recovery(&kf, &generate_key().unwrap()),
            Err(CryptoError::Decrypt)
        );
    }

    #[test]
    fn entries_cannot_be_swapped() {
        // The password entry must not pass as the recovery entry.
        let data = generate_key().unwrap();
        let recovery = generate_key().unwrap();
        let mut kf = create_key_file(&data, "geheim", &recovery, FAST).unwrap();
        kf.by_recovery = kf.by_password.clone();
        assert_eq!(
            unlock_with_recovery(&kf, &recovery),
            Err(CryptoError::Decrypt)
        );
    }

    #[test]
    fn password_is_unicode_normalized() {
        // "ä" as one character (NFC) and as a + diaeresis (NFD)
        let data = generate_key().unwrap();
        let kf = create_key_file(&data, "K\u{00e4}se", &generate_key().unwrap(), FAST).unwrap();
        assert_eq!(*unlock_with_password(&kf, "Ka\u{0308}se").unwrap(), *data);
    }

    #[test]
    fn password_change_keeps_data_key_and_recovery() {
        let data = generate_key().unwrap();
        let recovery = generate_key().unwrap();
        let kf = create_key_file(&data, "alt", &recovery, FAST).unwrap();
        let kf2 = change_password(&kf, &data, "neu", FAST).unwrap();
        assert_eq!(unlock_with_password(&kf2, "alt"), Err(CryptoError::Decrypt));
        assert_eq!(*unlock_with_password(&kf2, "neu").unwrap(), *data);
        assert_eq!(*unlock_with_recovery(&kf2, &recovery).unwrap(), *data);
        assert_ne!(kf.salt, kf2.salt);
    }

    #[test]
    fn key_file_json_round_trip() {
        let data = generate_key().unwrap();
        let kf = create_key_file(&data, "geheim", &generate_key().unwrap(), FAST).unwrap();
        let back: KeyFile = serde_json::from_str(&serde_json::to_string(&kf).unwrap()).unwrap();
        assert_eq!(*unlock_with_password(&back, "geheim").unwrap(), *data);
    }

    #[test]
    fn unknown_key_file_version_is_rejected() {
        let data = generate_key().unwrap();
        let mut kf = create_key_file(&data, "geheim", &generate_key().unwrap(), FAST).unwrap();
        kf.v = 2;
        assert_eq!(
            unlock_with_password(&kf, "geheim"),
            Err(CryptoError::Format)
        );
    }

    #[test]
    fn recovery_key_as_text() {
        let key = generate_key().unwrap();
        let text = format_recovery_key(&key);
        assert_eq!(text.split('-').count(), 13);
        assert_eq!(*parse_recovery_key(&text).unwrap(), *key);
        // Lower case and spaces instead of hyphens are accepted
        let loose = text.to_lowercase().replace('-', " ");
        assert_eq!(*parse_recovery_key(&loose).unwrap(), *key);
    }

    #[test]
    fn invalid_recovery_key() {
        assert_eq!(
            parse_recovery_key("ABCD-1234"),
            Err(CryptoError::RecoveryKeyFormat)
        );
        assert_eq!(parse_recovery_key(""), Err(CryptoError::RecoveryKeyFormat));
    }

    #[test]
    fn excessive_kdf_parameters_are_rejected() {
        let data = generate_key().unwrap();
        let recovery = generate_key().unwrap();
        let mut kf = create_key_file(&data, "geheim", &recovery, FAST).unwrap();
        kf.kdf.m_kib = 100 * 1024 * 1024; // 100 GiB
        assert_eq!(
            unlock_with_password(&kf, "geheim"),
            Err(CryptoError::Params)
        );
        assert_eq!(
            unlock_with_recovery(&kf, &recovery),
            Err(CryptoError::Params)
        );
        kf.kdf = KdfParams { t: 1000, ..FAST };
        assert_eq!(
            unlock_with_password(&kf, "geheim"),
            Err(CryptoError::Params)
        );
    }

    #[test]
    fn recommended_parameters_are_within_limits() {
        assert!(KdfParams::RECOMMENDED.within_limits());
    }

    #[test]
    fn recommended_parameters_are_valid() {
        let p = KdfParams::RECOMMENDED;
        assert!(Params::new(p.m_kib, p.t, p.p, Some(KEY_LEN)).is_ok());
    }

    /// Reference value computed with the reference implementation (PHC argon2 CLI):
    /// `argon2 <salt> -id -v 13 -t 1 -k 8 -p 1 -l 32 -r`. If this test fails after a library
    /// update, existing key files would become unreadable. Never change the expected value.
    #[test]
    fn key_derivation_matches_reference_value() {
        let k = derive_password_key("Korrekt Pferd Batterie", &[7u8; SALT_LEN], FAST).unwrap();
        assert_eq!(
            data_encoding::HEXLOWER.encode(k.as_ref()),
            "2afc765afed35251dd59975d06e8891240dd29dd7ba7c89fb23d24dbd7eae046"
        );
    }

    /// Derivation time with the recommended parameters (cargo test -- --ignored --nocapture).
    #[test]
    #[ignore]
    fn duration_of_recommended_parameters() {
        let start = std::time::Instant::now();
        derive_password_key(
            "Korrekt Pferd Batterie",
            &[7u8; SALT_LEN],
            KdfParams::RECOMMENDED,
        )
        .unwrap();
        println!("Argon2id 64 MiB, t=3: {:?}", start.elapsed());
    }
}
