import re


ID_PATTERN = r"[A-Za-z][A-Za-z0-9_-]{0,31}"
IDENTIFIER = re.compile(ID_PATTERN)
