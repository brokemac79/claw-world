"""Build a deterministic ZIP without credentials, user files or an npm install at the destination."""
from pathlib import Path
import os
import subprocess
import tempfile
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parent.parent
FILES = """
LICENSE NOTICE.md scripts/snow-launch.mjs scripts/verify-snow.mjs
snow-day/art/OFL.txt snow-day/art/dm-sans.woff2 snow-day/art/work.webp
snow-day/runtime/.dockerignore snow-day/runtime/Dockerfile
snow-day/runtime/package.json snow-day/runtime/package-lock.json
snow-day/landlock.yaml snow-day/report.html snow-day/report.js snow-day/report-v1.html snow-day/report-v1.js
""".split()
MODULES = """
audit cases change-set compare day-check day-plan day-view desk evidence git-day github-pr guest keys local-clock
notice plan policy private-day release report routine run-room shift today week
""".split()
RUNS = """
10 20 30 20-conflict 20-decline four-files four-folder four-minimal review-database
review-manual review-revision sweep filmed/private-day
""".split()
COMPILE = """
import {writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {dayTemplate} from './scripts/day-template.mjs'
for(const name of ['today','draft']){
  const html=await dayTemplate(name==='draft')
  if(html.split('DRAFT_INPUT').length!==(name==='draft'?2:1))throw Error('Unexpected draft template')
  await writeFile(join(process.argv[1],name+'.template'),html,{flag:'wx'})
}
"""

def build(destination):
    files = {name: ROOT / name for name in FILES}
    files.update({f'snow-day/{n}.mjs': ROOT / 'snow-day' / (n + '.mjs') for n in MODULES})
    files.update({f'snow-day/runs/{n}.json': ROOT / 'snow-day/runs' / (n + '.json') for n in RUNS})
    files['AGENTS.md'] = ROOT / 'scripts/desk-guide.md'
    files['scripts/day-template.mjs'] = ROOT / 'scripts/desk-packed.mjs'
    with tempfile.TemporaryDirectory(prefix='desk-') as tmp:
        subprocess.run(['node', '--input-type=module', '-e', COMPILE, tmp], cwd=ROOT, check=True)
        for name in ['today.template', 'draft.template']:
            files['scripts/' + name] = Path(tmp) / name
        output = Path(tmp) / 'kit.zip'
        with ZipFile(output, 'w') as z:
            for name, source in sorted(files.items()):
                data = source.read_bytes()
                if source.suffix != '.webp' and source.suffix != '.woff2':
                    data = data.replace(b'\r\n', b'\n')
                info = ZipInfo('Claw-World-Desk/' + name)
                info.create_system = 3
                info.external_attr = 0o100644 << 16
                z.writestr(info, data, compress_type=ZIP_DEFLATED, compresslevel=9)
        with ZipFile(output) as z:
            z.extractall(tmp)
        folder = Path(tmp) / 'Claw-World-Desk'
        subprocess.run(['node', 'scripts/verify-snow.mjs'], cwd=folder, check=True, stdout=subprocess.DEVNULL)
        subprocess.run(['node', '--input-type=module', '-e',
                        "import{dayPage}from'./snow-day/today.mjs';await dayPage()"],
                       cwd=folder, check=True)
        destination.parent.mkdir(exist_ok=True, parents=True)
        # Replace only the generated artifact. Do not follow existing symlinks.
        with tempfile.NamedTemporaryFile(dir=destination.parent, delete=False) as f:
            f.write(output.read_bytes())
        os.replace(f.name, destination)
        print(f'{len(files)} files, {destination.stat().st_size:,} bytes, local evidence verified')
        print(destination)

if __name__ == '__main__':
    build(ROOT / 'screens/Claw-World-Desk.zip')
