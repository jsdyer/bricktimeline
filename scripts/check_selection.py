"""Compare the curated facts with LEGO instruction pages. Never rewrites the selection."""
import argparse
import json
import re
import subprocess
import time
from html.parser import HTMLParser
from pathlib import Path
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]


class Visible(HTMLParser):
    def __init__(self):
        super().__init__()
        self.hidden = False
        self.content = []

    def handle_starttag(self, tag, attrs):
        if tag in ('script', 'style'):
            self.hidden = True

    def handle_endtag(self, tag):
        if tag in ('script', 'style'):
            self.hidden = False

    def handle_data(self, data):
        if not self.hidden:
            self.content.append(data.strip())


def verify(page, row):
    parser = Visible()
    parser.feed(page)
    text = ' '.join(' '.join(parser.content).split())
    text = text.replace('®', '').replace('™', '')
    match = re.search(r'#' + re.escape(row['id']) + r'\s*\|\s*([\d,]+) pieces\s*Year:\s*(\d{4})\b', text)
    if not match or row['name'] not in text[max(0, match.start()-160):match.start()]:
        raise ValueError('Confirm the page, set number and name')
    parts = int(match[1].replace(',', ''))
    year = int(match[2])
    if (year, parts) != (row['year'], row['parts']):
        raise ValueError(f'Check the listing for {year} with {parts} pieces')


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--saved', type=Path, help='Read existing SETNUMBER.html pages offline')
    cli.add_argument('numbers', nargs='*', help='Limit to the supplied set numbers')
    args = cli.parse_args()
    config = json.loads(subprocess.check_output([
        'node', '--input-type=module', '-e',
        'import {examples,settings} from "./web/config.mjs";console.log(JSON.stringify({examples,settings}));'
    ], cwd=ROOT))
    rows = config['examples']
    if set(args.numbers) - {r['id'] for r in rows}:
        cli.error('Unknown set number')
    failures = checks = 0
    for row in rows:
        number = row['id']
        if args.numbers and number not in args.numbers:
            continue
        checks += 1
        url = config['settings']['original'] + number
        try:
            if args.saved:
                page = (args.saved / (number+'.html')).read_text(encoding='utf-8')
            else:
                time.sleep(1)
                request = Request(url, headers={'User-Agent':'CoolCode research (+https://coolcode.ca/)'})
                with urlopen(request, timeout=22) as response:
                    page = response.read(4_000_000).decode('utf-8')
            verify(page, row)
        except (ValueError, OSError) as exc:
            print(f'Review {url} — {exc}')
            failures += 1
    print(f'{checks-failures} of {checks} listings matched')
    return 1 if failures or not checks else 0


if __name__ == '__main__':
    raise SystemExit(main())
