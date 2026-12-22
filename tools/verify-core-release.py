"""Fail closed on release state; verify npm bytes before a v1 website build.

Commands: publication | rendered SITE | smoke URL
Local v1 rendering is allowed for review; publication is mandatory in Pages CI.
"""
import hashlib
from html import unescape
import json
from pathlib import Path
import re
import sys
import time
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parent.parent
# The published Core 1.2.0 tarball must remain byte-identical to the reviewed
# release artifact used by the website gate.
SHA256 = 'b934af59f95af2ba1e9c4a201d931e8afc4088f017f9446b6348ba2bc4ed9b79'
ROUTES = {'index.html': 'Intelligence can propose',
          'developer.html': 'Veil developer documentation',
          'getting-started/installation.html': 'Installation',
          'getting-started/core-v1.html': 'Veil Core v1 onboarding',
          'getting-started/production.html': 'Core production considerations'}


def version():
    value = json.loads((ROOT / 'docs/_data/core.json').read_text())['version']
    if value not in ('0.6.0', '1.0.0', '1.1.0', '1.2.0'):
        raise ValueError('Unsupported website release version')
    return value


def fetch(url):
    with urlopen(url, timeout=15) as response:
        if response.status != 200:
            raise ValueError(f'HTTP {response.status}: {url}')
        data = response.read(20_000_001)
        if len(data) > 20_000_000:
            raise ValueError('Response exceeds release verification limit')
        return data


def publication(current):
    if current not in ('1.0.0', '1.1.0', '1.2.0'):
        print('PASS: v1 switch remains off; published Core 0.6.0 instructions retained')
        return
    metadata = json.loads(fetch(f'https://registry.npmjs.org/@veil-runtime%2fcore/{current}'))
    if metadata['name'] != '@veil-runtime/core' or metadata['version'] != current:
        raise ValueError('Registry identity mismatch')
    url = metadata['dist']['tarball']
    if url != f'https://registry.npmjs.org/@veil-runtime/core/-/core-{current}.tgz':
        raise ValueError('Unexpected registry artifact URL')
    if hashlib.sha256(fetch(url)).hexdigest() != SHA256:
        raise ValueError('Published artifact differs from qualified Core v1 bytes')
    print(f'PASS: npm Core v{current} publication and qualified SHA-256 verified')


def content_checks(read, current):
    for route, title in ROUTES.items():
        html = read(route).decode()
        text = unescape(re.sub(r'<[^>]*>', '', html))
        if title not in text or '<title>' not in html:
            raise ValueError(f'{route}: expected page/title missing')
        if '{{' in text or '{%' in text:
            raise ValueError(f'{route}: unrendered Liquid')
        if route in ('index.html', 'getting-started/installation.html', 'getting-started/core-v1.html'):
            expected = ('Core 1.0.0 is qualified but unpublished' if route == 'getting-started/core-v1.html' and current == '0.6.0'
                        else f'npm install @veil-runtime/core@{current}')
            if expected not in text:
                raise ValueError(f'{route}: release state/install command mismatch')
        if route != 'index.html' and f'Core version: v{current}' not in text and f'Core v{current} is published' not in text:
            raise ValueError(f'{route}: shared layout release mismatch')
        if current == '0.6.0' and 'npm install @veil-runtime/core@1.0.0' in text:
            raise ValueError(f'{route}: prelaunch output contains a v1 npm install command')
        if current == '1.0.0':
            # UI Developer Preview remains an accurate independent product label.
            if re.search(r'Core[^<\n]{0,100}(?:unpublished|coming soon|publication is on hold)', text, re.I):
                raise ValueError(f'{route}: stale Core release wording')
            if 'npm install @veil-runtime/core@0.6.0' in text:
                raise ValueError(f'{route}: stale install command')
    home = read('developer.html').decode()
    styles = re.findall(r'<link[^>]+href="([^"]+\.css)"', home)
    if not styles:
        raise ValueError('Homepage stylesheet missing')
    for style in styles:
        if not style.startswith('/veil/') or not read(style[len('/veil/'):]):
            raise ValueError('Missing stylesheet under /veil')


def smoke(url, current):
    if not url.startswith(('http://127.0.0.1:', 'https://')):
        raise ValueError('Smoke URL must be HTTPS or loopback review server')
    # At most three attempts, 15 seconds per request, no unbounded retries.
    for attempt in range(3):
        try:
            content_checks(lambda route: fetch(url.rstrip('/') + '/' + route), current)
            print('PASS: deployed routes, release text, install commands and stylesheet')
            return
        except Exception:
            if attempt == 2:
                raise
            time.sleep(5)


def main():
    current = version()
    mode = sys.argv[1]
    if mode == 'publication':
        publication(current)
    elif mode == 'rendered':
        site = Path(sys.argv[2])
        content_checks(lambda route: (site / route).read_bytes(), current)
        print(f'PASS: rendered release state {current}')
    elif mode == 'smoke':
        smoke(sys.argv[2], current)
    else:
        raise ValueError('Unknown verification mode')


if __name__ == '__main__':
    main()
