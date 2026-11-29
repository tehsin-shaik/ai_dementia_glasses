"""On-demand glasses modules a caregiver can switch on per patient.

The registry is the single source of truth for module keys, wearer-facing names,
and where each module can actually run. `availability` is honest about hardware:
"browser" modules work in any browser, "phone" modules need a phone's sensors
(geolocation, motion), and "simulated" modules have no browser API at all and run
only against a clearly labelled simulated companion device.
"""

from dataclasses import dataclass
from typing import Literal

from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import PatientModule

Availability = Literal["browser", "phone", "simulated"]


@dataclass(frozen=True)
class ModuleDefinition:
    key: str
    name: str
    description: str
    availability: Availability
    default_enabled: bool = True


MODULES: tuple[ModuleDefinition, ...] = (
    ModuleDefinition(
        "recognition",
        "Familiar faces and labelled objects",
        "Names caregiver-enrolled people and QR-labelled objects on request. Nothing is matched outside this profile.",
        "browser",
    ),
    ModuleDefinition(
        "reminders",
        "Reminders and alerts",
        "Shows the caregiver's schedule items as on-time reminders in the glasses display.",
        "browser",
    ),
    ModuleDefinition(
        "tracker",
        "Location tracker",
        "Shares the wearer's position with linked caregivers. Uses the phone's GPS when running on a phone.",
        "phone",
    ),
    ModuleDefinition(
        "zoom",
        "Zoom in and out",
        "Magnifies the camera view to help read signs and labels while moving around.",
        "browser",
    ),
    ModuleDefinition(
        "motion",
        "Activity and fall-risk monitoring",
        "Watches movement for long stillness or sudden falls. Uses the phone's motion sensors when running on a phone.",
        "phone",
    ),
    ModuleDefinition(
        "calls",
        "Calls to loved ones",
        "One-tap calls to the people a caregiver has added, placed through the connected phone.",
        "browser",
    ),
    ModuleDefinition(
        "vitals",
        "Vital signs",
        "Heart rate, body temperature and hours of sleep from a companion device. The browser prototype reads a labelled simulated device.",
        "simulated",
    ),
)

MODULE_KEYS = frozenset(definition.key for definition in MODULES)


def definition_for(key: str) -> ModuleDefinition:
    for definition in MODULES:
        if definition.key == key:
            return definition
    raise KeyError(key)


def module_states(db: Session, user_id: int) -> list[dict]:
    """Return every module for a patient, falling back to defaults for unsaved rows."""

    rows = {
        row.module_key: row
        for row in db.scalars(select(PatientModule).where(PatientModule.user_id == user_id))
    }
    states = []
    for definition in MODULES:
        row = rows.get(definition.key)
        states.append(
            {
                "key": definition.key,
                "name": definition.name,
                "description": definition.description,
                "availability": definition.availability,
                "enabled": row.enabled if row is not None else definition.default_enabled,
                "settings": dict(row.settings or {}) if row is not None else {},
            }
        )
    return states


def set_module_state(
    db: Session,
    user_id: int,
    key: str,
    *,
    enabled: bool | None = None,
    settings: dict | None = None,
) -> PatientModule:
    if key not in MODULE_KEYS:
        raise KeyError(key)
    row = db.scalar(
        select(PatientModule).where(PatientModule.user_id == user_id, PatientModule.module_key == key)
    )
    if row is None:
        row = PatientModule(user_id=user_id, module_key=key, enabled=definition_for(key).default_enabled, settings={})
        db.add(row)
    if enabled is not None:
        row.enabled = enabled
    if settings is not None:
        row.settings = settings
    return row
