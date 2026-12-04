"""Validate and stage the supplied game bundle for GitHub Pages."""

import argparse
from html.parser import HTMLParser
from pathlib import Path
import re
import shutil
import subprocess
from tempfile import TemporaryDirectory


RELEASE_NAME = re.compile(r"(?:Mewvival|Surmowval)-v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.html")
GAME_VERSION = re.compile(r"""\bconst\s+VERSION\s*=\s*["']([^"']+)["']""")
CSS_REFERENCE = re.compile(r"""@import\b|url\(\s*["']?([^"'\s)]+)""", re.IGNORECASE)
RESOURCE_ATTRIBUTES = {
    "audio": ("src",),
    "base": ("href",),
    "embed": ("src",),
    "iframe": ("src",),
    "image": ("href", "xlink:href"),
    "img": ("src", "srcset"),
    "input": ("src",),
    "link": ("href",),
    "object": ("data",),
    "script": ("src",),
    "source": ("src", "srcset"),
    "track": ("src",),
    "use": ("href", "xlink:href"),
    "video": ("src", "poster"),
}


class GameMarkup(HTMLParser):
    def __init__(self):
        super().__init__()
        self.dependencies = []
        self.start_enabled = False
        self.startup_error_hidden = False
        self.in_style = False

    def handle_starttag(self, tag, attributes):
        attrs = dict(attributes)
        for name in RESOURCE_ATTRIBUTES.get(tag, ()):
            target = attrs.get(name)
            if target and not target.strip().lower().startswith(("data:", "#")):
                self.dependencies.append(f"<{tag} {name}={target[:120]!r}>")
        self.check_style(attrs.get("style") or "")
        if tag == "style":
            self.in_style = True
        if tag == "button" and attrs.get("id") == "startPlay":
            self.start_enabled = "disabled" not in attrs
        if attrs.get("id") == "startupError":
            self.startup_error_hidden = "hidden" in attrs

    def handle_endtag(self, tag):
        if tag == "style":
            self.in_style = False

    def handle_data(self, data):
        if self.in_style:
            self.check_style(data)

    def check_style(self, css):
        for match in CSS_REFERENCE.finditer(css):
            target = match[1]
            if not target or not target.lower().startswith(("data:", "#")):
                self.dependencies.append(match[0][:120])


def prepare(release, output):
    version = RELEASE_NAME.fullmatch(release.name)
    if not version:
        raise ValueError(f"Expected a Mewvival-vMAJOR.MINOR.PATCH.html bundle: {release}")
    markup = release.read_text(encoding="utf-8")
    if GAME_VERSION.findall(markup) != [".".join(version.groups())]:
        raise ValueError(f"{release.name}: the game VERSION must match the filename.")
    if '<meta name="mewvival-edition" content="standard">' not in markup or not re.search(
        r"^const DEVELOPER_EDITION=false;$", markup, re.MULTILINE
    ) or re.search(
        r"\b(?:DeveloperGrowth|quickGrowth|adjustPoints|editDevelopment|bindDevelopment|resetTemporaryGrowth|"
        r"applyDeveloperGrowth|openDeveloperGrowth|devGrowth|devPoints|devMeta|endingTest|spawnJson)\b|Shift\+F8",
        markup,
    ):
        raise ValueError("Pages requires a standard bundle with no developer-only entry points.")
    page = GameMarkup()
    page.feed(markup)
    page.close()
    if page.dependencies:
        raise ValueError(f"{release.name}: non-embedded dependencies: {', '.join(page.dependencies)}")
    output.mkdir(parents=True, exist_ok=True)
    index = output / "index.html"
    if any(path != index for path in output.iterdir()) or index.is_symlink():
        raise ValueError(f"Use a dedicated Pages output directory: {output}")
    shutil.copyfile(release, index)
    print(f"Staged {release.name} as {index}", flush=True)
    return index


def verify_startup(index, chrome):
    with TemporaryDirectory(prefix="surmowval-pages-chrome-") as profile:
        result = subprocess.run(
            [chrome, "--headless", "--no-sandbox", "--disable-gpu", "--no-first-run",
             "--disable-background-networking", "--host-resolver-rules=MAP * ~NOTFOUND",
             f"--user-data-dir={profile}", "--virtual-time-budget=1000", "--dump-dom",
             index.resolve().as_uri()],
            capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=45,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )
    page = GameMarkup()
    page.feed(result.stdout)
    page.close()
    if result.returncode or not page.start_enabled or not page.startup_error_hidden:
        raise ValueError("The game failed to reach the start menu when opened as a standalone file.")
    print("Verified standalone startup with Chrome and external DNS disabled.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("release", type=Path, help="Standalone HTML produced by build-release.py")
    parser.add_argument("output", type=Path)
    parser.add_argument("--chrome", help="Chrome executable for the standalone startup check")
    args = parser.parse_args()
    try:
        index = prepare(args.release, args.output)
        if args.chrome:
            verify_startup(index, args.chrome)
    except (OSError, ValueError, subprocess.TimeoutExpired) as error:
        parser.exit(1, f"{error}\n")


if __name__ == "__main__":
    main()
