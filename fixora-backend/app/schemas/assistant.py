"""One turn of the chat with the assistant. The server keeps nothing between turns: the app sends back `expecting`."""
from datetime import date as date_
from typing import Literal

from pydantic import Field, model_validator

from app.schemas.booking import CamelModel, _text


class Command(CamelModel):
    """Something the assistant can do. Buttons carry these, so a tap is never misread."""

    name: Literal["hello", "status", "move", "move_to", "cancel", "cancel_yes", "keep", "tell_team"]
    code: str | None = Field(default=None, max_length=12)  # which booking
    date: date_ | None = None
    time: str | None = Field(default=None, max_length=5)
    topic: str | None = Field(default=None, max_length=60)
    text: str | None = Field(default=None, max_length=500)


class Button(CamelModel):
    """Opens a screen (`href`), or sends a command."""

    label: str
    href: str | None = None
    command: Command | None = None


class AskIn(CamelModel):
    message: _text(1, 500) | None = None
    command: Command | None = None
    expecting: Command | None = None  # copied from the last reply

    @model_validator(mode="after")
    def _one(self):
        if (self.message is None) == (self.command is None):
            raise ValueError("Send a message or a command")
        return self


class AnswerOut(CamelModel):
    text: str
    buttons: list[Button] = []
    expecting: Command | None = None  # what the next typed message is an answer to
    changed: bool = False  # something was moved, cancelled or sent: reload it
