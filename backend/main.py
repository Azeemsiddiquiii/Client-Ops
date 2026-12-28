import hashlib
import hmac
import os
import secrets
from datetime import UTC, datetime, timedelta

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy import or_, select, text
from sqlalchemy.exc import IntegrityError, OperationalError
from sqlalchemy.orm import Session
from starlette.exceptions import HTTPException as HTTPError

import schemas as s
from models import (
    Activity,
    Client,
    Company,
    Invite,
    Project,
    Task,
    User,
    Workspace,
    engine,
    password,
)

app = FastAPI(
    title="ClientOps",
    docs_url="/api/docs",
    openapi_url="/api/openapi.json",
    redoc_url=None,
)
hasher = PasswordHasher(memory_cost=32768, parallelism=2)
key = hmac.digest(password.encode(), b"clientops.session.v1", "sha256")
secure = os.getenv("COOKIE_SECURE", "true") == "true"
resources = {
    "companies": Company,
    "clients": Client,
    "projects": Project,
    "tasks": Task,
}


def error(status, message):
    return JSONResponse({"detail": message}, status_code=status)


@app.exception_handler(HTTPError)
async def api_error(request, exc):
    return error(exc.status_code, exc.detail)


@app.exception_handler(RequestValidationError)
async def invalid(request, exc):
    issue = exc.errors()[0]
    return error(422, f"{issue['loc'][-1]} • {issue['msg']}")


@app.exception_handler(IntegrityError)
async def conflict(request, exc):
    return error(
        409, "Duplicate or linked record. Check the email or remove dependencies first."
    )


@app.exception_handler(OperationalError)
async def unavailable(request, exc):
    return error(503, "Database unavailable")


@app.middleware("http")
async def csrf(request: Request, call_next):
    # No cross-origin requests allowed. A custom header forces browsers to preflight.
    if (
        request.method not in ("GET", "HEAD", "OPTIONS")
        and request.headers.get("X-ClientOps") != "1"
    ):
        return error(403, "Missing request header")
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    return response


def session():
    with Session(engine) as db:
        yield db


def current(request: Request, db: Session = Depends(session)):
    try:
        token = jwt.decode(
            request.cookies.get("session", ""),
            key,
            algorithms=["HS256"],
            options={"require": ["exp", "sub", "version"]},
        )
        user = db.get(User, int(token["sub"]))
        if user and user.version == token["version"]:
            return user
    except jwt.InvalidTokenError:
        pass
    raise HTTPException(401, "Please sign in again.")


def admin(user: User = Depends(current)):
    if user.role != "Admin":
        raise HTTPException(403, "Administrator access required")
    return user


def profile(user):
    return dict(id=user.id, name=user.name, email=user.email, role=user.role)


def issue(user, response):
    ttl = 8 * 3600
    token = jwt.encode(
        dict(
            sub=str(user.id),
            version=user.version,
            exp=datetime.now(UTC) + timedelta(seconds=ttl),
        ),
        key,
        algorithm="HS256",
    )
    response.set_cookie(
        "session", token, httponly=True, secure=secure, samesite="strict", max_age=ttl
    )
    return profile(user)


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/ready")
def ready(db: Session = Depends(session)):
    db.execute(text("SELECT id FROM users LIMIT 1"))
    return {"status": "ready"}


@app.post("/api/register", status_code=201)
def register(data: s.Register, response: Response, db: Session = Depends(session)):
    if data.invite:
        invite = db.scalar(
            select(Invite)
            .where(
                Invite.email == data.email,
                Invite.digest == hashlib.sha256(data.invite.encode()).hexdigest(),
                Invite.expires > datetime.now(UTC).replace(tzinfo=None),
            )
            .with_for_update()
        )
        if not invite:
            raise HTTPException(400, "Invalid or expired invitation")
        workspace_id = invite.workspace_id
        db.delete(invite)
    else:
        if not data.workspace.strip():
            raise HTTPException(422, "Enter your workspace name")
        workspace = Workspace(name=data.workspace.strip())
        db.add(workspace)
        db.flush()
        workspace_id = workspace.id
    user = User(
        name=data.name,
        email=data.email,
        password_hash=hasher.hash(data.password),
        workspace_id=workspace_id,
        role="Employee" if data.invite else "Admin",
    )
    db.add(user)
    db.commit()
    return issue(user, response)


@app.post("/api/login")
def login(data: s.Login, response: Response, db: Session = Depends(session)):
    user = db.scalar(select(User).where(User.email == data.email))
    try:
        if user and hasher.verify(user.password_hash, data.password):
            return issue(user, response)
    except VerifyMismatchError:
        pass
    raise HTTPException(401, "Incorrect email or password")


@app.post("/api/logout")
def logout(
    response: Response, user: User = Depends(current), db: Session = Depends(session)
):
    user.version += 1
    db.commit()
    response.delete_cookie("session")
    return {"status": "signed out"}


@app.put("/api/profile")
def update(
    data: s.Named, user: User = Depends(current), db: Session = Depends(session)
):
    user.name = data.name
    db.commit()
    return profile(user)


@app.post("/api/invites")
def invite_employee(
    data: s.Email, user: User = Depends(admin), db: Session = Depends(session)
):
    code = secrets.token_urlsafe(24)
    db.add(
        Invite(
            email=data.email,
            workspace_id=user.workspace_id,
            digest=hashlib.sha256(code.encode()).hexdigest(),
            expires=datetime.now(UTC).replace(tzinfo=None) + timedelta(days=2),
        )
    )
    db.commit()
    return {"code": code}


def visible(model, user):
    query = select(model).where(model.workspace_id == user.workspace_id)
    if user.role == "Admin" or model is User:
        return query
    if model is Activity:
        return query.where(Activity.actor_id == user.id)
    if model is Task:
        return query.where(Task.owner_id == user.id)
    if model is Project:
        return query.where(
            or_(
                Project.owner_id == user.id,
                Project.id.in_(visible(Task, user).with_only_columns(Task.project_id)),
            )
        )
    if model is Client:
        return query.where(
            Client.id.in_(visible(Project, user).with_only_columns(Project.client_id))
        )
    return query.where(
        Company.id.in_(visible(Client, user).with_only_columns(Client.company_id))
    )


def lookup(db, model, record_id, user):
    obj = db.scalar(visible(model, user).where(model.id == record_id))
    if obj is None:
        raise HTTPException(404, "Record unavailable")
    return obj


def public(obj):
    return {
        c.name: getattr(obj, c.name)
        for c in obj.__table__.columns
        if c.name != "workspace_id"
    }


@app.get("/api/workspace")
def overview(user: User = Depends(current), db: Session = Depends(session)):
    result = {
        name: [
            public(obj)
            for obj in db.scalars(visible(model, user).order_by(model.id.desc()))
        ]
        for name, model in resources.items()
    }
    return dict(
        **result,
        me=profile(user),
        workspace=db.get(Workspace, user.workspace_id).name,
        users=[profile(u) for u in db.scalars(visible(User, user))],
        activity=[
            public(a)
            for a in db.scalars(
                visible(Activity, user)
                .order_by(Activity.created.desc(), Activity.id.desc())
                .limit(12)
            )
        ],
    )


def routes(name, model, schema):
    path = "/api/" + name
    permission = current if model is Task else admin

    def save(db, data, user, obj=None):
        values = data.model_dump()
        if model is Client:
            lookup(db, Company, data.company_id, user)
        if model is Project:
            lookup(db, Client, data.client_id, user)
            values["progress"] = (
                100 if data.status == "Completed" else min(99, data.progress)
            )
        if model in (Project, Task):
            lookup(db, User, data.owner_id, user)
        if model is Task:
            lookup(db, Project, data.project_id, user)
            if user.role != "Admin" and data.owner_id != user.id:
                raise HTTPException(
                    403, "Employees can only assign tasks to themselves"
                )
        verb = "updated" if obj else "created"
        if obj is None:
            obj = model(workspace_id=user.workspace_id)
            db.add(obj)
        for field, value in values.items():
            setattr(obj, field, value)
        record(db, user, obj, verb)
        return public(obj)

    def record(db, user, obj, verb):
        db.add(
            Activity(
                workspace_id=user.workspace_id,
                actor_id=user.id,
                message=f"{verb} {model.__name__.lower()} · {obj.name}",
            )
        )
        db.commit()

    @app.get(path, tags=[name])
    def listing(user: User = Depends(current), db: Session = Depends(session)):
        return [public(o) for o in db.scalars(visible(model, user))]

    @app.get(path + "/{item_id}", tags=[name])
    def read(
        item_id: int, user: User = Depends(current), db: Session = Depends(session)
    ):
        return public(lookup(db, model, item_id, user))

    @app.post(path, tags=[name], status_code=201)
    def create(
        data: schema, user: User = Depends(permission), db: Session = Depends(session)
    ):
        return save(db, data, user)

    @app.put(path + "/{item_id}", tags=[name])
    def edit(
        item_id: int,
        data: schema,
        user: User = Depends(permission),
        db: Session = Depends(session),
    ):
        return save(db, data, user, lookup(db, model, item_id, user))

    @app.delete(path + "/{item_id}", tags=[name], status_code=204)
    def remove(
        item_id: int, user: User = Depends(permission), db: Session = Depends(session)
    ):
        obj = lookup(db, model, item_id, user)
        db.delete(obj)
        record(db, user, obj, "deleted")


for resource, model in resources.items():
    routes(resource, model, getattr(s, model.__name__ + "In"))


@app.get("/api/config")
def config():
    return {"demo": os.getenv("DEMO") == "true"}


@app.post("/api/demo/{role}")
def demo(role: str, response: Response, db: Session = Depends(session)):
    if config()["demo"] and role in ("admin", "maya"):
        user = db.scalar(
            select(User).where(User.demo, User.email == role + "@forma.example.com")
        )
        if user:
            return issue(user, response)
    raise HTTPException(404, "Demo account unavailable")
