"""
Shared identity handling for all connectors.

Real identity (login/email) is kept alongside a hashed anon_id: the
self/manager view needs to show a person their own name, but any
cross-person aggregate (team efficiency, "who's active") should key
off anon_id so it's not accidentally another ranking mechanism.
"""
import hashlib

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured


def get_salt():
    salt = settings.ANON_ID_SALT
    if not salt:
        raise ImproperlyConfigured(
            "ANON_ID_SALT is not set. Add a long random value to .env, for example "
            "the output of: python -c 'import secrets; print(secrets.token_hex(32))'"
        )
    return salt


def make_anon_id(value):
    """Salted SHA-256 of a login or email. None if there is nothing to hash."""
    if not value:
        return None
    return hashlib.sha256((value.lower() + get_salt()).encode("utf-8")).hexdigest()


def github_anon_id(author):
    """
    Developer ID for a GitHub author dict. Uses the login, because most people
    hide their email on GitHub. Falls back to the email if there is no login.
    """
    if not isinstance(author, dict):
        return None
    return make_anon_id(author.get("login") or author.get("email"))


def build_identity(*, login=None, email=None, display_name=None):
    return {
        "login": login,
        "email": email,
        "display_name": display_name,
        "anon_id": make_anon_id(email or login),
    }
