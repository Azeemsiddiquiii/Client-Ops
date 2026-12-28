import os
from datetime import UTC, date, datetime
from pathlib import Path

from sqlalchemy import URL, ForeignKey, create_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

password = (
    os.getenv("POSTGRES_PASSWORD")
    or Path(os.environ["POSTGRES_PASSWORD_FILE"]).read_text().strip()
)
engine = create_engine(
    URL.create(
        "postgresql+psycopg",
        username="clientops",
        password=password,
        host=os.getenv("DB_HOST", "postgres"),
        database=os.getenv("DB_NAME", "clientops"),
    ),
    pool_pre_ping=True,
    pool_size=4,
    max_overflow=4,
)


class Base(DeclarativeBase):
    id: Mapped[int] = mapped_column(primary_key=True)


class Workspace(Base):
    __tablename__ = "workspaces"
    name: Mapped[str]


class Scoped(Base):
    __abstract__ = True
    workspace_id: Mapped[int] = mapped_column(ForeignKey("workspaces.id"), index=True)


class User(Scoped):
    __tablename__ = "users"
    name: Mapped[str]
    email: Mapped[str] = mapped_column(unique=True)
    password_hash: Mapped[str]
    role: Mapped[str]
    demo: Mapped[bool] = mapped_column(default=False)
    version: Mapped[int] = mapped_column(default=0)


class Invite(Scoped):
    __tablename__ = "invites"
    email: Mapped[str]
    digest: Mapped[str] = mapped_column(unique=True)
    expires: Mapped[datetime]


class Contact(Scoped):
    __abstract__ = True
    name: Mapped[str]
    email: Mapped[str]
    phone: Mapped[str]
    status: Mapped[str]


class Company(Contact):
    __tablename__ = "companies"


class Client(Contact):
    __tablename__ = "clients"
    company_id: Mapped[int] = mapped_column(ForeignKey("companies.id"))


class Work(Scoped):
    __abstract__ = True
    name: Mapped[str]
    status: Mapped[str]
    priority: Mapped[str]
    deadline: Mapped[date]
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id"))


class Project(Work):
    __tablename__ = "projects"
    client_id: Mapped[int] = mapped_column(ForeignKey("clients.id"))
    progress: Mapped[int]


class Task(Work):
    __tablename__ = "tasks"
    project_id: Mapped[int] = mapped_column(ForeignKey("projects.id"))


class Activity(Scoped):
    __tablename__ = "activity"
    message: Mapped[str]
    actor_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    created: Mapped[datetime] = mapped_column(
        default=lambda: datetime.now(UTC).replace(tzinfo=None)
    )
