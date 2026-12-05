from app.security import (
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)


def test_password_hash_roundtrip():
    hashed = hash_password("correct horse")
    assert hashed != "correct horse"
    assert verify_password("correct horse", hashed)
    assert not verify_password("wrong", hashed)


def test_verify_password_handles_garbage_hash():
    assert not verify_password("x", "not-a-bcrypt-hash")


def test_token_roundtrip():
    token = create_access_token(42)
    assert decode_access_token(token) == 42


def test_expired_and_tampered_tokens_are_rejected():
    expired = create_access_token(1, expires_minutes=-1)
    assert decode_access_token(expired) is None
    assert decode_access_token(create_access_token(1) + "x") is None
