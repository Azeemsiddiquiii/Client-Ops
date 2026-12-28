"""Populate a local demo only when explicitly enabled."""

import os
import secrets
from datetime import UTC, date, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from main import hasher
from models import Activity, Client, Company, Project, Task, User, Workspace, engine


def populate(db):
    if db.scalar(select(User.id).limit(1)):
        return
    space = Workspace(name="Forma Studio")
    db.add(space)
    db.flush()

    def create(model, **values):
        row = model(workspace_id=space.id, **values)
        db.add(row)
        db.flush()
        return row

    users = []
    for i, name in enumerate(["Alex Morgan", "Maya Chen", "Noah Ellis", "Isha Rao"]):
        users.append(
            create(
                User,
                demo=True,
                name=name,
                email=["admin", "maya", "noah", "isha"][i] + "@forma.example.com",
                role="Employee" if i else "Admin",
                password_hash=hasher.hash(secrets.token_urlsafe(24)),
            )
        )
    clients = []
    companies = []
    for i, name in enumerate(
        [
            "Orbit Labs",
            "Evergreen",
            "Sora Health",
            "Meridian",
            "Copperline",
            "Kite Works",
            "Linear House",
            "Portico",
        ]
    ):
        domain = name.lower().replace(" ", "") + ".example.com"
        companies.append(
            create(
                Company,
                name=name,
                email="hello@" + domain,
                phone=f"+1 202 555 012{i}",
                status="Active",
            )
        )
    for i, name in enumerate(
        [
            "Olivia Park",
            "James Foster",
            "Mila Shah",
            "Leah Davis",
            "Arun Mehta",
            "Kai Andersen",
            "Eva Green",
            "Will Day",
            "Lila Brooks",
            "Sam Park",
            "Ana Diaz",
            "Dan Chen",
        ]
    ):
        company = companies[i % 8]
        clients.append(
            create(
                Client,
                name=name,
                email=name.split()[0].lower() + "@" + company.email.split("@")[1],
                phone=f"+1 415 555 01{i:02}",
                company_id=company.id,
                status="Active" if i != 9 else "Inactive",
            )
        )
    projects = []
    today = date.today()
    for i, name in enumerate(
        [
            "Customer portal",
            "Brand refresh",
            "Mobile onboarding",
            "Analytics dashboard",
            "Product launch",
            "Design system",
            "Platform migration",
            "Website redesign",
            "Market research",
            "Partner toolkit",
            "Member experience",
            "Sales automation",
        ]
    ):
        status = [
            "In progress",
            "In progress",
            "Planning",
            "In progress",
            "On hold",
            "In progress",
            "Planning",
            "In progress",
            "Completed",
            "Completed",
            "Completed",
            "Completed",
        ][i]
        projects.append(
            create(
                Project,
                name=name,
                client_id=clients[i].id,
                owner_id=users[i % 4].id,
                priority=["High", "Medium", "Low"][i % 3],
                deadline=today + timedelta(days=i * 3 + 2 if i < 8 else -i),
                status=status,
                progress=[76, 54, 10, 68, 32, 42, 5, 86, 100, 100, 100, 100][i],
            )
        )
    for i, name in enumerate(
        [
            "Review portal wireframes",
            "Prepare brand guidelines",
            "Map signup journey",
            "Validate report exports",
            "Review launch assets",
            "Audit component library",
            "Plan data import",
            "Refine homepage copy",
            "Update permissions",
            "Gather client feedback",
            "Test signup flow",
            "Document metrics",
            "Approve typography",
            "Publish style tokens",
            "Verify backups",
            "Deliver final mockups",
        ]
    ):
        create(
            Task,
            name=name,
            project_id=projects[i % 8].id,
            owner_id=users[i % 4].id,
            priority=["High", "Medium", "Low"][i % 3],
            deadline=today + timedelta(days=i + 1),
            status=["To do", "In progress", "Completed", "To do", "In progress"][i % 5],
        )
    for i, event in enumerate(
        [
            "updated Customer portal",
            "completed Approve typography",
            "added Sora Health",
            "created Analytics dashboard",
            "updated Brand refresh",
        ]
    ):
        create(
            Activity,
            actor_id=users[i % 4].id,
            message=event,
            created=datetime.now(UTC).replace(tzinfo=None)
            - timedelta(minutes=[4, 24, 49, 115, 210][i]),
        )
    db.commit()


if __name__ == "__main__" and os.getenv("DEMO") == "true":
    with Session(engine) as db:
        populate(db)
