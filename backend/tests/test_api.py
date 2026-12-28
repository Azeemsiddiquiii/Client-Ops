import secrets

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from main import app, engine, session


@pytest.fixture
def browser():
    with engine.connect() as connection:
        transaction = connection.begin()

        def isolated():
            with Session(
                bind=connection, join_transaction_mode="create_savepoint"
            ) as db:
                yield db

        app.dependency_overrides[session] = isolated
        try:
            yield lambda: TestClient(app, base_url="https://testserver", headers={"X-ClientOps": "1"})
        finally:
            app.dependency_overrides.clear()
            transaction.rollback()


def signup(c, invite="", email=None):
    values = dict(
        name="Sam Lee",
        workspace="Nova",
        invite=invite,
        email=email or secrets.token_hex(8) + "@example.com",
        password=secrets.token_urlsafe(16),
    )
    r = c.post("/api/register", json=values)
    assert r.status_code == 201, r.text
    return values, r.json()


def test_session(browser):
    c = browser()
    assert c.get("/api/workspace").status_code == 401
    assert TestClient(app).post("/api/logout").status_code == 403
    values, user = signup(c)
    assert user["role"] == "Admin"
    token = c.cookies.get("session")
    assert c.post("/api/logout").is_success
    c.cookies.set("session", token)
    assert c.get("/api/workspace").status_code == 401
    c.cookies.clear()
    credentials = {k: values[k] for k in ("email", "password")}
    assert (
        c.post(
            "/api/login", json={**credentials, "password": "incorrect-pass"}
        ).status_code
        == 401
    )
    assert c.post("/api/login", json=credentials).is_success
    assert c.put("/api/profile", json={"name": "New name"}).json()["name"] == "New name"


def test_crud_and_access(browser):
    a, b, e = browser(), browser(), browser()
    _, admin = signup(a)
    signup(b)
    email = secrets.token_hex(8) + "@example.com"
    invite = a.post("/api/invites", json={"email": email}).json()["code"]
    values, employee = signup(e, invite, email)
    assert employee["role"] == "Employee"
    assert b.post("/api/register", json=values).status_code == 400

    def create(path, body):
        r = a.post("/api/" + path, json=body)
        assert r.status_code == 201, r.text
        url = "/api/" + path + "/" + str(r.json()["id"])
        assert a.get(url).json()["name"] == body["name"]
        assert a.put(url, json={**body, "name": "Changed"}).json()["name"] == "Changed"
        for method in ("GET", "PUT", "DELETE"):
            assert b.request(method, url, json=body).status_code == 404
        return r.json()["id"], url

    contact = dict(
        name="Nova", email="test@example.com", phone="555-0123", status="Active"
    )
    company, co = create("companies", contact)
    client, cl = create("clients", {**contact, "company_id": company})
    assert (
        b.post("/api/clients", json={**contact, "company_id": company}).status_code
        == 404
    )
    assert e.post("/api/companies", json=contact).status_code == 403
    work = dict(
        name="Build", owner_id=admin["id"], deadline="2030-05-01", priority="High"
    )
    project, pr = create(
        "projects", dict(**work, client_id=client, progress=30, status="In progress")
    )
    assert not e.get("/api/projects").json()
    task = {
        **work,
        "project_id": project,
        "status": "To do",
        "owner_id": employee["id"],
    }
    _, ta = create("tasks", task)
    assert e.get(cl).is_success
    assert e.put(ta, json={**task, "owner_id": admin["id"]}).status_code == 403
    assert e.put(ta, json={**task, "status": "Completed"}).is_success
    assert a.get(ta).json()["status"] == "Completed"
    assert a.delete(pr).status_code == 409
    for url in (ta, pr, cl, co):
        assert a.delete(url).status_code == 204
        assert a.get(url).status_code == 404
