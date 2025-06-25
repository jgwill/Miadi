#!/usr/bin/env python3
import sys
import re
from pathlib import Path

PART = sys.argv[1] if len(sys.argv) > 1 else 'patch'
pyproject = Path('pyproject.toml')
text = pyproject.read_text()
match = re.search(r'^version\s*=\s*"(\d+)\.(\d+)\.(\d+)"', text, re.MULTILINE)
if not match:
    sys.exit('version not found')
major, minor, patch = map(int, match.groups())
if PART == 'major':
    major += 1
    minor = 0
    patch = 0
elif PART == 'minor':
    minor += 1
    patch = 0
else:
    patch += 1
new_version = f'{major}.{minor}.{patch}'
text = re.sub(r'^version\s*=\s*"(\d+\.\d+\.\d+)"', f'version = "{new_version}"', text, flags=re.MULTILINE)
pyproject.write_text(text)
print(new_version)

