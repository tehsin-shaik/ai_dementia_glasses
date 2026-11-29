"""QR labels for caregiver-defined important objects.

A label encodes only an opaque token (`memorycue:object:<token>`), never the
object's name or the patient's identity, so a printed sticker reveals nothing
on its own. Scanning resolves the token inside the selected profile only.
"""

import secrets

from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import ImportantObject

LABEL_PREFIX = "memorycue:object:"


def new_label_token() -> str:
    return secrets.token_hex(8)


def label_value(token: str) -> str:
    return f"{LABEL_PREFIX}{token}"


def parse_label(value: str) -> str | None:
    text = value.strip()
    if not text.startswith(LABEL_PREFIX):
        return None
    token = text[len(LABEL_PREFIX) :]
    return token if token and all(ch in "0123456789abcdef" for ch in token) else None


def resolve_label(db: Session, user_id: int, value: str) -> ImportantObject | None:
    token = parse_label(value)
    if token is None:
        return None
    return db.scalar(
        select(ImportantObject).where(ImportantObject.user_id == user_id, ImportantObject.label_token == token)
    )
