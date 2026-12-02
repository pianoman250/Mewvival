"""Build a versioned, standalone Surmowval HTML."""

import argparse
import base64
import json
import os
from pathlib import Path
import re
from tempfile import NamedTemporaryFile


VERSION = re.compile(r"""^\s*const\s+VERSION\s*=\s*["']([^"']+)["']\s*;""", re.MULTILINE)
SEMVER = r"(?:0|[1-9][0-9]*)(?:\.(?:0|[1-9][0-9]*)){2}"
RELEASE_VERSION = rf"{SEMVER}(?:-demo)?"


def replace_declaration(markup, pattern, replacement):
    markup, count = re.subn(pattern, replacement, markup, flags=re.MULTILINE)
    if count != 1:
        raise ValueError(f"Expected exactly one declaration for {pattern}, found {count}.")
    return markup


def source_array(source, name, as_set=False):
    start, end = ("new Set(", ")") if as_set else ("", "")
    match = re.search(
        rf"\bconst\s+{name}\s*=\s*{re.escape(start)}(\[[^\n]*\]){re.escape(end)}\s*;",
        source,
    )
    if not match:
        raise ValueError(f"Could not read {name} from the game source.")
    return json.loads(match[1])


def bundle(docs):
    def png(path):
        data = (docs / path).read_bytes()
        if not data.startswith(b"\x89PNG\r\n\x1a\n"):
            raise ValueError(f"Invalid PNG: {path}")
        return "data:image/png;base64," + base64.b64encode(data).decode("ascii")

    def inline_asset(tag):
        def replace(match):
            path = (docs / match[1]).resolve()
            if not path.is_relative_to(docs):
                raise ValueError(f"Build dependency must be inside docs/: {match[1]}")
            return f"<{tag}>\n{path.read_text(encoding='utf-8')}\n</{tag}>"
        return replace

    markup = (docs / "index.html").read_text(encoding="utf-8")
    versions = VERSION.findall(markup)
    if len(versions) != 1 or not re.fullmatch(RELEASE_VERSION, versions[0]):
        raise ValueError("docs/index.html must define exactly one MAJOR.MINOR.PATCH VERSION, optionally ending in -demo.")
    version = versions[0]
    markup = re.sub(r'<link rel="stylesheet" href="([^"]+)">', inline_asset("style"), markup)
    markup = re.sub(r'<script src="([^"]+)"></script>', inline_asset("script"), markup)

    enemy_source = (docs / "enemy-types.js").read_text(encoding="utf-8")
    directions = source_array(enemy_source, "directions")
    enemy_definitions = re.search(r"^\s*const definitions = \{([\s\S]*?)^\s*\};", enemy_source, re.MULTILINE)
    entries = re.findall(r"^([ \t]+)(\w+):[ \t]*\{", enemy_definitions[1], re.MULTILINE) if enemy_definitions else []
    top_level_indent = min((len(indent) for indent, _ in entries), default=0)
    types = [kind for indent, kind in entries if len(indent) == top_level_indent]
    if not types:
        raise ValueError("Could not read enemy types from docs/enemy-types.js.")
    enemies = {
        kind: [png(f"assets/enemy/enemy_{kind}_{direction}.png") for direction in directions]
        for kind in types
    }
    markup = replace_declaration(
        markup, r"^const enemySpriteURLs=.*?;$",
        lambda _: f"const enemySpriteURLs={json.dumps(enemies)};",
    )

    player_source = (docs / "player-sprites.js").read_text(encoding="utf-8")
    front = source_array(player_source, "forward", as_set=True)
    expressions = sorted(["normal", *source_array(player_source, "priority")])
    player = {}
    for expression in expressions:
        basic = expression == "normal"
        suffix = "" if basic else f"_{expression}"
        filenames = {direction: f"player_{direction}{suffix}.png" for direction in (directions if basic else front)}
        player[expression] = {
            direction: png(f"assets/player/{expression}/{name}")
            for direction, name in sorted(filenames.items(), key=lambda item: item[1])
        }
    markup = replace_declaration(
        markup, r'^  const urls = Object\.fromEntries\(\["normal"[\s\S]*?^  \]\)\);',
        lambda _: f"  const urls = {json.dumps(player)};",
    )

    def inline_sprite_set(match):
        images = {key: png(path) for key, path in json.loads(match[2]).items()}
        return f"const {match[1]}={json.dumps(images)};"

    for kind in ("mapItem", "xp", "projectile", "support"):
        markup = replace_declaration(markup, rf"^const ({kind}SpriteURLs)=(\{{[^\n]*\}});$", inline_sprite_set)
    if re.search(r"<script\b[^>]*\bsrc=|<link\b[^>]*\bhref=|\./assets/", markup):
        raise ValueError("The generated HTML still references an external asset.")
    return version, markup.encode("utf-8")


def build(repo, output_dir, replace=False):
    version, markup = bundle((repo / "docs").resolve())
    output = output_dir / f"Surmowval-v{version}.html"
    output.parent.mkdir(parents=True, exist_ok=True)
    staged = NamedTemporaryFile(dir=output.parent, suffix=".tmp", delete=False)
    temp_path = Path(staged.name)
    try:
        with staged:
            staged.write(markup)
        if replace:
            temp_path.replace(output)
        else:
            # Publish the complete file without replacing an existing name.
            try:
                os.link(temp_path, output)
            except FileExistsError:
                if output.read_bytes() != markup:
                    raise ValueError(f"{output} already exists with different contents. Use --replace to rebuild it.")
    finally:
        temp_path.unlink(missing_ok=True)
    return output


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output-dir", type=Path, help="Output directory (default: Release/ beside the repository).")
    parser.add_argument("--replace", action="store_true", help="Replace the existing build for this version.")
    args = parser.parse_args()
    repo = Path(__file__).resolve().parents[2]
    output_dir = args.output_dir if args.output_dir is not None else repo.parent / "Release"
    try:
        output = build(repo, output_dir.resolve(), args.replace)
    except (OSError, ValueError) as error:
        parser.exit(1, f"{error}\n")
    print(output)


if __name__ == "__main__":
    main()
