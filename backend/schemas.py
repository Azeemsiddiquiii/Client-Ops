from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Named(Input):
    name: str = Field(min_length=1, max_length=100, pattern=r".*\S.*")

    @field_validator("name")
    @classmethod
    def normalize(cls, v):
        return v.strip()


class Email(Input):
    email: EmailStr

    @field_validator("email")
    @classmethod
    def lower(cls, value):
        return value.lower()


class Login(Email):
    password: str = Field(min_length=10, max_length=128)


class Register(Login, Named):
    workspace: str = Field(default="", max_length=100)
    invite: str = Field(default="", max_length=100)


class CompanyIn(Email, Named):
    phone: str = Field(max_length=30, pattern=r"^[0-9+() .-]{5,30}$")
    status: Literal["Active", "Inactive"]


class ClientIn(CompanyIn):
    company_id: int


class WorkIn(Named):
    priority: Literal["Low", "Medium", "High"]
    deadline: date
    owner_id: int


class ProjectIn(WorkIn):
    client_id: int
    progress: int = Field(ge=0, le=100)
    status: Literal["Planning", "In progress", "On hold", "Completed"]


class TaskIn(WorkIn):
    project_id: int
    status: Literal["To do", "In progress", "Completed"]
