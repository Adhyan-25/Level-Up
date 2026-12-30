import re

IDENTIFIER = re.compile(r"[A-Za-z][A-Za-z0-9_-]{0,31}")


def valid_id(value):
    return isinstance(value, str) and IDENTIFIER.fullmatch(value) is not None
