use axum::{Json, extract::State};
use base64::{
    Engine,
    engine::general_purpose::{STANDARD, URL_SAFE_NO_PAD},
};
use ciborium::Value;
use p256::ecdsa::{Signature, VerifyingKey, signature::Verifier};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use super::{CurrentUser, SessionResponse, create_session, random_token, sha256};
use crate::{AppState, error::ApiError};

const CHALLENGE_SECONDS: i32 = 300;
const FLAG_USER_PRESENT: u8 = 0x01;
const FLAG_BACKUP_ELIGIBLE: u8 = 0x08;
const FLAG_BACKED_UP: u8 = 0x10;
const FLAG_ATTESTED: u8 = 0x40;

fn decode(value: &str) -> Result<Vec<u8>, ApiError> {
    URL_SAFE_NO_PAD
        .decode(value.trim_end_matches('='))
        .map_err(|_| ApiError::BadRequest("invalid encoding"))
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Challenge {
    challenge_id: String,
    challenge: String,
    rp_id: String,
    user_id: Option<String>,
    user_name: Option<String>,
}

#[derive(Deserialize)]
struct ClientData {
    #[serde(rename = "type")]
    kind: String,
    challenge: String,
    origin: String,
}

fn check_client_data(state: &AppState, raw: &[u8], kind: &str, challenge: &str) -> Result<(), ApiError> {
    let data: ClientData =
        serde_json::from_slice(raw).map_err(|_| ApiError::BadRequest("invalid client data"))?;
    if data.kind != kind || data.challenge.trim_end_matches('=') != challenge {
        return Err(ApiError::BadRequest("challenge mismatch"));
    }
    if data.origin != state.config.passkey_origin {
        return Err(ApiError::BadRequest("origin mismatch"));
    }
    Ok(())
}

struct AuthData<'a> {
    flags: u8,
    counter: u32,
    rest: &'a [u8],
}

fn parse_auth_data<'a>(state: &AppState, data: &'a [u8]) -> Result<AuthData<'a>, ApiError> {
    if data.len() < 37 {
        return Err(ApiError::BadRequest("invalid authenticator data"));
    }
    if data[..32] != sha256(state.config.passkey_rp_id.as_bytes())[..] {
        return Err(ApiError::BadRequest("rp mismatch"));
    }
    let flags = data[32];
    if flags & FLAG_USER_PRESENT == 0 {
        return Err(ApiError::BadRequest("user not present"));
    }
    let counter = u32::from_be_bytes(data[33..37].try_into().expect("4 bytes"));
    Ok(AuthData { flags, counter, rest: &data[37..] })
}

fn cose_es256_key(cose: &[u8]) -> Result<VerifyingKey, ApiError> {
    let invalid = || ApiError::BadRequest("unsupported passkey key");
    let value: Value = ciborium::from_reader(cose).map_err(|_| invalid())?;
    let map = value.as_map().ok_or_else(invalid)?;
    let field = |key: i64| {
        map.iter()
            .find(|(k, _)| k.as_integer().is_some_and(|k| i128::from(k) == key as i128))
            .map(|(_, v)| v)
    };
    let int = |key| field(key).and_then(Value::as_integer).map(i128::from);
    if int(1) != Some(2) || int(3) != Some(-7) || int(-1) != Some(1) {
        return Err(invalid());
    }
    let x = field(-2).and_then(Value::as_bytes).ok_or_else(invalid)?;
    let y = field(-3).and_then(Value::as_bytes).ok_or_else(invalid)?;
    let mut point = vec![0x04];
    point.extend_from_slice(x);
    point.extend_from_slice(y);
    VerifyingKey::from_sec1_bytes(&point).map_err(|_| invalid())
}

fn verify_signature(cose: &[u8], authenticator_data: &[u8], client_data: &[u8], der: &[u8]) -> Result<(), ApiError> {
    let key = cose_es256_key(cose)?;
    let signature = Signature::from_der(der).map_err(|_| ApiError::BadRequest("invalid signature"))?;
    let mut signed = authenticator_data.to_vec();
    signed.extend_from_slice(&sha256(client_data));
    key.verify(&signed, &signature).map_err(|_| ApiError::BadRequest("invalid signature"))
}

pub async fn sign_in_options(State(state): State<AppState>) -> Result<Json<Challenge>, ApiError> {
    let challenge_id = random_token();
    let challenge = random_token();
    super::store_verification(&state, &format!("mobile-passkey-auth:{challenge_id}"), &challenge, CHALLENGE_SECONDS)
        .await?;
    Ok(Json(Challenge {
        challenge_id,
        challenge,
        rp_id: state.config.passkey_rp_id.clone(),
        user_id: None,
        user_name: None,
    }))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SignInBody {
    challenge_id: String,
    credential_id: String,
    authenticator_data: String,
    client_data_json: String,
    signature: String,
}

pub async fn sign_in(
    State(state): State<AppState>,
    Json(body): Json<SignInBody>,
) -> Result<Json<SessionResponse>, ApiError> {
    let challenge = super::take_verification(&state, &format!("mobile-passkey-auth:{}", body.challenge_id))
        .await?
        .ok_or(ApiError::BadRequest("challenge expired"))?;
    let client_data = decode(&body.client_data_json)?;
    check_client_data(&state, &client_data, "webauthn.get", &challenge)?;

    let credential_id = URL_SAFE_NO_PAD.encode(decode(&body.credential_id)?);
    let row: Option<(Uuid, Uuid, String, i32)> = sqlx::query_as(
        "select id, user_id, public_key, counter from auth_passkeys where credential_id = $1",
    )
    .bind(&credential_id)
    .fetch_optional(&state.db)
    .await?;
    let (passkey_id, user_id, public_key, stored_counter) = row.ok_or(ApiError::BadRequest("unknown passkey"))?;

    let authenticator_data = decode(&body.authenticator_data)?;
    let auth = parse_auth_data(&state, &authenticator_data)?;
    let key_bytes = STANDARD
        .decode(&public_key)
        .or_else(|_| URL_SAFE_NO_PAD.decode(public_key.trim_end_matches('=')))
        .map_err(|_| ApiError::Internal("stored passkey key is not base64".into()))?;
    verify_signature(&key_bytes, &authenticator_data, &client_data, &decode(&body.signature)?)?;

    let stored_counter = stored_counter.max(0) as u32;
    if (auth.counter > 0 || stored_counter > 0) && auth.counter <= stored_counter {
        return Err(ApiError::BadRequest("passkey counter replayed"));
    }
    sqlx::query("update auth_passkeys set counter = $2 where id = $1")
        .bind(passkey_id)
        .bind(auth.counter as i32)
        .execute(&state.db)
        .await?;
    Ok(Json(create_session(&state, user_id).await?))
}

pub async fn register_options(State(state): State<AppState>, user: CurrentUser) -> Result<Json<Challenge>, ApiError> {
    let (email,): (String,) = sqlx::query_as("select email from auth_users where id = $1")
        .bind(user.id)
        .fetch_one(&state.db)
        .await?;
    let challenge_id = random_token();
    let challenge = random_token();
    super::store_verification(
        &state,
        &format!("mobile-passkey-register:{challenge_id}"),
        &format!("{}:{challenge}", user.id),
        CHALLENGE_SECONDS,
    )
    .await?;
    Ok(Json(Challenge {
        challenge_id,
        challenge,
        rp_id: state.config.passkey_rp_id.clone(),
        user_id: Some(URL_SAFE_NO_PAD.encode(rand::random::<[u8; 32]>())),
        user_name: Some(email),
    }))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RegisterBody {
    challenge_id: String,
    credential_id: String,
    attestation_object: String,
    client_data_json: String,
    name: Option<String>,
}

#[derive(Serialize)]
pub struct Registered {
    id: Uuid,
}

pub async fn register(
    State(state): State<AppState>,
    user: CurrentUser,
    Json(body): Json<RegisterBody>,
) -> Result<Json<Registered>, ApiError> {
    let stored = super::take_verification(&state, &format!("mobile-passkey-register:{}", body.challenge_id))
        .await?
        .ok_or(ApiError::BadRequest("challenge expired"))?;
    let (owner, challenge) = stored.split_once(':').ok_or(ApiError::BadRequest("challenge expired"))?;
    if owner != user.id.to_string() {
        return Err(ApiError::BadRequest("challenge expired"));
    }
    let client_data = decode(&body.client_data_json)?;
    check_client_data(&state, &client_data, "webauthn.create", challenge)?;

    let attestation: Value = ciborium::from_reader(&decode(&body.attestation_object)?[..])
        .map_err(|_| ApiError::BadRequest("invalid attestation"))?;
    let auth_data = attestation
        .as_map()
        .and_then(|map| map.iter().find(|(k, _)| k.as_text() == Some("authData")))
        .and_then(|(_, v)| v.as_bytes())
        .ok_or(ApiError::BadRequest("invalid attestation"))?;
    let auth = parse_auth_data(&state, auth_data)?;
    if auth.flags & FLAG_ATTESTED == 0 || auth.rest.len() < 18 {
        return Err(ApiError::BadRequest("invalid attestation"));
    }
    let aaguid = Uuid::from_slice(&auth.rest[..16]).map_err(|_| ApiError::BadRequest("invalid attestation"))?;
    let id_len = u16::from_be_bytes([auth.rest[16], auth.rest[17]]) as usize;
    let after_id = 18 + id_len;
    if auth.rest.len() <= after_id {
        return Err(ApiError::BadRequest("invalid attestation"));
    }
    let credential_id = &auth.rest[18..after_id];
    if credential_id != decode(&body.credential_id)? {
        return Err(ApiError::BadRequest("credential mismatch"));
    }
    let mut cursor = std::io::Cursor::new(&auth.rest[after_id..]);
    let _: Value = ciborium::from_reader(&mut cursor).map_err(|_| ApiError::BadRequest("invalid attestation"))?;
    let cose = &auth.rest[after_id..after_id + cursor.position() as usize];
    cose_es256_key(cose)?;

    let name = body.name.map(|name| name.trim().chars().take(64).collect::<String>()).filter(|name| !name.is_empty());
    let (id,): (Uuid,) = sqlx::query_as(
        "insert into auth_passkeys
           (user_id, name, public_key, credential_id, counter, device_type, backed_up, transports, aaguid, created_at)
         values ($1, $2, $3, $4, $5, $6, $7, 'internal,hybrid', $8, now())
         returning id",
    )
    .bind(user.id)
    .bind(name.unwrap_or_else(|| "iPhone".into()))
    .bind(STANDARD.encode(cose))
    .bind(URL_SAFE_NO_PAD.encode(credential_id))
    .bind(auth.counter as i32)
    .bind(if auth.flags & FLAG_BACKUP_ELIGIBLE != 0 { "multiDevice" } else { "singleDevice" })
    .bind(auth.flags & FLAG_BACKED_UP != 0)
    .bind(aaguid.to_string())
    .fetch_one(&state.db)
    .await?;
    Ok(Json(Registered { id }))
}

#[cfg(test)]
mod tests {
    use super::*;
    use p256::ecdsa::{SigningKey, signature::Signer};

    fn cose_for(key: &SigningKey) -> Vec<u8> {
        let point = key.verifying_key().to_sec1_point(false);
        let bytes = point.as_bytes();
        let map = Value::Map(vec![
            (Value::Integer(1.into()), Value::Integer(2.into())),
            (Value::Integer(3.into()), Value::Integer((-7).into())),
            (Value::Integer((-1).into()), Value::Integer(1.into())),
            (Value::Integer((-2).into()), Value::Bytes(bytes[1..33].to_vec())),
            (Value::Integer((-3).into()), Value::Bytes(bytes[33..65].to_vec())),
        ]);
        let mut out = Vec::new();
        ciborium::into_writer(&map, &mut out).unwrap();
        out
    }

    #[test]
    fn verifies_es256_assertion() {
        let key = SigningKey::from_slice(&[7u8; 32]).unwrap();
        let cose = cose_for(&key);
        let mut auth_data = sha256(b"guffin.fun");
        auth_data.push(FLAG_USER_PRESENT);
        auth_data.extend_from_slice(&1u32.to_be_bytes());
        let client_data = br#"{"type":"webauthn.get","challenge":"abc","origin":"https://guffin.fun"}"#;
        let mut signed = auth_data.clone();
        signed.extend_from_slice(&sha256(client_data));
        let signature: Signature = key.sign(&signed);
        let der = signature.to_der();

        assert!(verify_signature(&cose, &auth_data, client_data, der.as_bytes()).is_ok());
        let tampered = br#"{"type":"webauthn.get","challenge":"abd","origin":"https://guffin.fun"}"#;
        assert!(verify_signature(&cose, &auth_data, tampered, der.as_bytes()).is_err());
        let stored = STANDARD.encode(&cose);
        assert!(cose_es256_key(&STANDARD.decode(stored).unwrap()).is_ok());
    }
}
