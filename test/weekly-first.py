"""Build the committed planner from scratch, then offline, preserving existing work."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile


npm = shutil.which("npm.cmd" if os.name == "nt" else "npm")


def run(*flags, success=True):
    result = subprocess.run([npm, "run", "--silent", "week", *flags], cwd=source,
                            env=env, capture_output=True, timeout=90)
    if not success:
        assert result.returncode and not result.stdout
        return result.stderr.decode()
    assert not result.returncode, result.stderr[-250:]
    receipt = json.loads(result.stdout)
    assert receipt["mode"] == "offline" and receipt["inputs"] == "none"
    assert "dates" in receipt["first"] and "out of chat" in receipt["first"]
    (path,) = [p for p in tmp.glob("Claw-World-Week-*/Claw-World-Week.html")
               if p.as_uri() == receipt["week"]]
    assert list(path.parent.iterdir()) == [path]
    html = path.read_text(encoding="utf-8")
    for text in ("week-start", "week-ics", "script-src 'sha256-", "connect-src 'none'"):
        assert text in html
    assert not (source / "hq/node_modules").exists()
    return path


with tempfile.TemporaryDirectory(prefix="Claw private week ") as where:
    tmp = Path(where).resolve()
    source = tmp / "clean copy"
    source.mkdir()
    env = dict(os.environ, TMP=where, TEMP=where, TMPDIR=where)
    subprocess.run(["git", "-c", "core.autocrlf=false", "archive", "HEAD",
                    "--format=tar", "--output=" + str(tmp / "source.tar")], check=True)
    shutil.unpack_archive(tmp / "source.tar", source, filter="data")
    deps = source / "node_modules"
    assert not deps.exists()
    assert "Choose files in the browser" in run("--", "private.ics", success=False)
    assert not deps.exists()
    first = run()
    content = first.read_bytes()
    first.write_text("keep this copy")
    env["npm_config_offline"] = "true"
    second = run()
    assert first != second and second.read_bytes() == content
    assert first.read_text() == "keep this copy"
    manifest = deps / "ical.js/package.json"
    manifest.write_text('{"version":"0.0.0"}')
    assert "Existing dependencies differ" in run(success=False)
    assert json.loads(manifest.read_text())["version"] == "0.0.0"
    assert len(list(tmp.glob("Claw-World-Week-*"))) == 2
    print("PASS two fresh destinations, identical offline rebuild, no HQ install, prior work preserved",
          len(content), "bytes")
