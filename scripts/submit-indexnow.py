#!/usr/bin/env python3
"""Submit changed canonical guide URLs to IndexNow once the production copy is live."""
import argparse
import json
import re
import subprocess
import time
from html.parser import HTMLParser
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = "https://www.factsmack.com"
GUIDE_PATH = re.compile(r"(?:(?:ko|zh|es)/)?guides/[a-z0-9-]+\.html")
KEY_PATH = re.compile(r"[a-f0-9]{32}\.txt")


class GuideParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.canonical = None
        self.inside_main = False
        self.parts = []
        self.links = []

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        if tag == "link" and attributes.get("rel") == "canonical":
            self.canonical = attributes.get("href")
        if tag == "main":
            self.inside_main = True
        if tag == "a" and self.inside_main:
            self.links.append(attributes.get("href"))

    def handle_endtag(self, tag):
        if tag == "main":
            self.inside_main = False

    def handle_data(self, data):
        if self.inside_main and data.strip():
            self.parts.append(" ".join(data.split()))

    @property
    def signature(self):
        return self.canonical, self.parts, self.links


def parse(text):
    parser = GuideParser()
    parser.feed(text)
    return parser


def changed_guides(before, after):
    changed = subprocess.check_output(
        ["git", "diff", "--name-only", "--diff-filter=AM", before, after],
        cwd=ROOT, text=True,
    ).splitlines()
    return sorted(path for path in changed if GUIDE_PATH.fullmatch(path) and (ROOT / path).is_file())


def get(url):
    with urlopen(Request(url, headers={"User-Agent": "FACt.Smack-IndexNow/1.0"}), timeout=15) as response:
        if response.status != 200:
            raise RuntimeError(f"{url}: HTTP {response.status}")
        return response.read().decode("utf-8")


def main():
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("--before", required=True)
    args.add_argument("--after", required=True)
    args.add_argument("--dry-run", action="store_true")
    args = args.parse_args()
    files = changed_guides(args.before, args.after)
    expected = {}
    for path in files:
        url = f"{ORIGIN}/{path[:-5]}"
        signature = parse((ROOT / path).read_text()).signature
        if signature[0] != url:
            raise ValueError(f"Unexpected canonical: {path}")
        expected[url] = signature
    if not expected:
        print("No changed guides.")
        return
    if args.dry_run:
        print("\n".join(expected))
        return
    keys = [path for path in (ROOT / "public").iterdir() if KEY_PATH.fullmatch(path.name)]
    if len(keys) != 1:
        raise ValueError("Expected one IndexNow verification file")
    key = keys[0].stem
    key_url = f"{ORIGIN}/{key}.txt"
    for attempt in range(20):
        try:
            if get(key_url).strip() == key and all(parse(get(url)).signature == signature for url, signature in expected.items()):
                break
        except (HTTPError, URLError, TimeoutError):
            pass
        if attempt == 19:
            raise RuntimeError("Production guides or public verification key are not live yet")
        time.sleep(30)
    payload = {"host": "www.factsmack.com", "key": key, "keyLocation": key_url, "urlList": list(expected)}
    request = Request("https://api.indexnow.org/indexnow", data=json.dumps(payload).encode(), headers={"Content-Type": "application/json; charset=utf-8"}, method="POST")
    with urlopen(request, timeout=30) as response:
        if response.status not in (200, 202):
            raise RuntimeError(f"IndexNow returned {response.status}")
        print(f"IndexNow accepted HTTP {response.status}: {len(expected)} canonical guides")
        print("\n".join(expected))


if __name__ == "__main__":
    main()

