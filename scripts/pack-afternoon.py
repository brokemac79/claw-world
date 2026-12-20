"""Build the optional project-review skill from two known files only."""
import os
import subprocess
import tempfile
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent.parent


def build():
    subprocess.run(['node', 'scripts/pack-draft.mjs'], cwd=ROOT, check=True)
    output = ROOT / 'screens' / 'Claw-World-Afternoon.zip'
    sources = {'SKILL.md': ROOT / 'scripts/afternoon-skill.md',
               'Claw-World-Draft.mjs': ROOT / 'screens/Claw-World-Draft.mjs'}
    with tempfile.TemporaryDirectory(dir=output.parent) as directory:
        archive = Path(directory) / 'skill.zip'
        with ZipFile(archive, 'w') as z:
            for name, path in sources.items():
                info = ZipInfo('claw-afternoon/' + name)
                info.create_system = 3
                info.external_attr = 0o100644 << 16
                z.writestr(info, path.read_bytes().replace(b'\r\n', b'\n'),
                           compress_type=ZIP_DEFLATED, compresslevel=9)
        os.replace(archive, output)
    print(output)


if __name__ == '__main__':
    build()
