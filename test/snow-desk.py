"""Portable private kit. Run from a developer install with Node, Git and Python."""
import datetime
import json
import os
from pathlib import Path
import subprocess
import tempfile
from urllib.request import url2pathname
from urllib.parse import urlparse
from zipfile import ZipFile
import sys

root = Path(__file__).resolve().parent.parent
build = [sys.executable, 'scripts/desk-kit.py']
archive = root / 'screens/Claw-World-Desk.zip'
subprocess.run(build, cwd=root, check=True)
first = archive.read_bytes()
subprocess.run(build, cwd=root, check=True)
assert archive.read_bytes() == first
with tempfile.TemporaryDirectory(prefix='desk kit ') as temp:
    base = Path(temp)
    with ZipFile(archive) as z:
        assert all(name.startswith('Claw-World-Desk/') and '..' not in name.split('/')
                   for name in z.namelist())
        assert not any(name.endswith(('.mp4', '.exe', '.dll', '.node', '.env'))
                       or '/node_modules/' in name or '/screens/' in name for name in z.namelist())
        z.extractall(base)
    desk = base / 'Claw-World-Desk'
    repo = base / 'Private checkout'
    repo.mkdir()
    def git(*args, cwd=repo):
        return subprocess.check_output(['git', '-c', 'user.name=Sample',
                                        '-c', 'user.email=local@example.invalid',
                                        '-c', 'commit.gpgSign=false', *args], cwd=cwd).decode().strip()
    def fixture(path):
        git('init', '-q', '-b', 'main', cwd=path)
        (path / 'PRIVATE.sql').write_text('DO-NOT-READ', encoding='utf8')
        git('add', 'PRIVATE.sql', cwd=path)
        git('commit', '-qm', 'PRIVATE-CHANGE', cwd=path)
    fixture(repo)
    before = git('rev-parse', 'HEAD')
    def launch(source, *args):
        return subprocess.run(['node', str(source / 'scripts/snow-launch.mjs'), *args],
                              cwd=repo, text=True, encoding='utf8', capture_output=True)
    assert launch(desk).returncode != 0
    assert launch(desk, '--live', '--check').returncode != 0
    day = (datetime.date.today() + datetime.timedelta(days=9)).isoformat()
    args = ['--draft', '.', '--date', day, '--pickup', '14:35', '--walk', '17', '--deadline', '15:12']
    assert launch(desk, *args, '--check').returncode == 0
    assert not (desk / 'screens').exists()
    def draft(source):
        p = launch(source, *args)
        assert p.returncode == 0, p.stderr
        file = Path(url2pathname(urlparse(p.stdout.strip().splitlines()[-1]).path))
        assert file.resolve().parent == (source / 'screens').resolve()
        text = file.read_text(encoding='utf8')
        assert 'connect-src \'none\'' in text and 'ical.js 2.2.1' in text
        assert all(x not in text for x in [str(repo), before, 'PRIVATE.sql', 'PRIVATE-CHANGE', 'DO-NOT-READ'])
        assert all(x in text for x in [day, '14:35', '15:12', '"walk":17'])
        return file, text
    _, packed = draft(desk)
    file, source = draft(root)
    # The test created this unique source-side file with exclusive creation.
    file.unlink()
    assert packed == source
    subprocess.run(['node', 'scripts/pack-draft.mjs'], cwd=root, check=True)
    portable = base / 'Claw-World-Draft.mjs'
    portable.write_bytes((root / 'screens' / portable.name).read_bytes())
    def one(*flags, location=base):
        env = dict(os.environ, TMPDIR=str(location), TEMP=str(location), TMP=str(location))
        return subprocess.run(['node', str(portable), *args, *flags], cwd=repo, env=env,
                              text=True, encoding='utf8', capture_output=True)
    assert one('--check').returncode == 0
    assert one('--live').returncode != 0
    assert one(location=repo).returncode != 0
    assert not list(base.glob('claw-world-*/Claw-World-Draft.html'))
    result = one()
    assert result.returncode == 0, result.stderr
    page = Path(url2pathname(urlparse(result.stdout.strip().splitlines()[-1]).path))
    assert page.parent.parent.resolve() == base.resolve()
    assert page.read_text(encoding='utf8') == source
    if os.name == 'posix':
        assert not page.stat().st_mode & 0o077
        assert not page.parent.stat().st_mode & 0o077
    assert not (desk / 'node_modules').exists()
    assert git('rev-parse', 'HEAD') == before and git('status', '--porcelain') == ''
    checked = subprocess.check_output(['node', 'scripts/verify-snow.mjs', '--json'], cwd=desk)
    assert json.loads(checked)['consistent']
    # Refuse to use a kit extracted inside the target before writing any file.
    nested = base / 'other'
    nested.mkdir()
    fixture(nested)
    with ZipFile(archive) as z:
        z.extractall(nested)
    denied = launch(nested / 'Claw-World-Desk', '--draft', str(nested))
    assert denied.returncode != 0 and 'outside' in denied.stderr
    assert not (nested / 'Claw-World-Desk/screens').exists()
    print('PASS deterministic kit, sample proof, three equivalent drafts, no project edits, relative target, nested kit and temp blocked')
