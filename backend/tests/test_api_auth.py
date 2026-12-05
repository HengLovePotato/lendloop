def test_register_login_and_me(client):
    res = client.post(
        "/api/auth/register",
        json={"email": "Ana@Example.com", "password": "longpassword", "full_name": "Ana"},
    )
    assert res.status_code == 201
    res = client.post(
        "/api/auth/login", json={"email": "ana@example.com", "password": "longpassword"}
    )
    assert res.status_code == 200
    token = res.json()["access_token"]
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["email"] == "ana@example.com"


def test_duplicate_email_is_rejected(client, make_user):
    user = make_user()
    res = client.post(
        "/api/auth/register",
        json={"email": user["email"].upper(), "password": "longpassword", "full_name": "Dup"},
    )
    assert res.status_code == 409


def test_validation_errors(client):
    res = client.post(
        "/api/auth/register", json={"email": "nope", "password": "short", "full_name": "A"}
    )
    assert res.status_code == 422
    fields = {e["loc"][-1] for e in res.json()["detail"]}
    assert {"email", "password", "full_name"} <= fields


def test_wrong_password(client, make_user):
    user = make_user()
    res = client.post("/api/auth/login", json={"email": user["email"], "password": "wrongpass"})
    assert res.status_code == 401


def test_protected_routes_require_token(client):
    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/auth/me", headers={"Authorization": "Bearer junk"}).status_code == 401
    assert client.get("/api/dashboard").status_code == 401


def test_update_profile(client, make_user):
    user = make_user()
    res = client.patch("/api/users/me", json={"bio": "Hi!"}, headers=user["headers"])
    assert res.status_code == 200
    assert res.json()["bio"] == "Hi!"


def test_health(client):
    assert client.get("/api/health").json() == {"status": "ok"}
