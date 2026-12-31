#!/usr/bin/env python3
"""Render the benchmark comparison from recorded evidence; makes no model calls."""
import argparse
import base64
import hashlib
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
MARKER = '<!-- FROZEN_RESULTS_EMBED -->'


def render(template: Path, results: Path, out: Path) -> str:
    if out.resolve() in {template.resolve(), results.resolve()}:
        raise ValueError('Output must not overwrite the source template or result record.')
    html = template.read_text(encoding='utf-8')
    if html.count(MARKER) != 1:
        raise ValueError('Expected exactly one embed marker in template.')
    raw = results.read_bytes()
    data = json.loads(raw.decode('utf-8'))
    if not isinstance(data, dict) or not isinstance(data.get('conditions'), dict):
        raise ValueError('Expected a benchmark object with a conditions object.')
    if not all(isinstance(data['conditions'].get(k), dict) for k in ('single', 'team')):
        raise ValueError('Expected single and team condition records.')
    # Base64 is an inert encoding of *exact* UTF-8 file bytes, including whitespace.
    # It cannot contain '<', hence even a JSON string containing '</script>' is safe.
    encoded = base64.b64encode(raw).decode('ascii')
    digest = hashlib.sha256(raw).hexdigest()
    block = (f'<script id="embedded-results" type="application/octet-stream" '
             f'data-sha256="{digest}">{encoded}</script>')
    out.write_bytes(html.replace(MARKER, block).encode('utf-8'))
    return digest


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--template', type=Path, default=HERE / 'page' / 'index.html')
    parser.add_argument('--results', type=Path, default=HERE / 'results.json')
    parser.add_argument('--out', type=Path, default=HERE / 'index.html')
    args = parser.parse_args()
    try:
        digest = render(args.template, args.results, args.out)
    except (OSError, ValueError) as exc:
        parser.exit(1, f'Render failed: {exc}\n')
    print(f'Rendered {args.out.name}; source results SHA-256 {digest}')


if __name__ == '__main__':
    main()
