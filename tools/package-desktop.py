"""Build a self-contained MailHub desktop zip from the compiled frontend."""
import argparse
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
TARGETS = {'win-x64': 'Windows-x64', 'osx-arm64': 'macOS-arm64', 'osx-x64': 'macOS-x64'}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('rid', choices=TARGETS)
    parser.add_argument('--out', type=Path, default=ROOT / 'artifacts')
    args = parser.parse_args()
    assets = ROOT / 'frontend/dist'
    if not (assets / 'index.html').exists():
        parser.error('Build the frontend with npm run build first.')
    args.out.mkdir(parents=True, exist_ok=True)
    name = 'MailHub-' + TARGETS[args.rid]
    windows = args.rid.startswith('win')
    with tempfile.TemporaryDirectory() as scratch:
        publish = Path(scratch) / 'publish'
        folder = Path(scratch) / name
        folder.mkdir()
        subprocess.run([os.environ.get('MAILHUB_DOTNET', 'dotnet'), 'publish',
                        'backend/src/MailHub.Host', '-c', 'Release', '-r', args.rid,
                        '--self-contained', 'true', '-p:PublishSingleFile=true',
                        '-p:IncludeNativeLibrariesForSelfExtract=true',
                        '-p:DebugType=None', '-p:DebugSymbols=false',
                        '-p:NuGetLockFilePath=obj/desktop-' + args.rid + '.lock.json',
                        '-o', str(publish)], cwd=ROOT, check=True)
        binary = 'MailHub.Host.exe' if windows else 'MailHub.Host'
        shutil.copy2(publish / binary, folder / binary)
        shutil.copy2(publish / 'implemented-operations.json', folder)
        shutil.copytree(assets, folder / 'wwwroot')
        shutil.copytree(ROOT / 'licenses', folder / 'licenses')
        for filename in ['LICENSE', 'NOTICE', 'THIRD-PARTY-NOTICES.md']:
            shutil.copy2(ROOT / filename, folder)
        if windows:
            (folder / 'Demo.cmd').write_bytes(b'@echo off\r\n"%~dp0MailHub.Host.exe" --demo\r\n')
        else:
            for filename, flag in [('MailHub.command', ''), ('Demo.command', ' --demo')]:
                launch = folder / filename
                launch.write_text('#!/bin/sh\ncd "$(dirname "$0")" || exit 1\nexec ./MailHub.Host' + flag + ' "$@"\n')
                launch.chmod(0o755)
        archive = args.out / (name + '.zip')
        with zipfile.ZipFile(archive, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as target:
            for item in sorted(folder.rglob('*')):
                if item.is_file():
                    target.write(item, item.relative_to(folder.parent))
        print(archive)

if __name__ == '__main__':
    main()
