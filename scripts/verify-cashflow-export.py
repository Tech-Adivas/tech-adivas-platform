#!/usr/bin/env python3
"""Verify a source ZIP before optionally extracting it into a NEW reference directory."""
import argparse
import hashlib
import json
from pathlib import Path, PurePosixPath
import stat
from zipfile import ZipFile

parser = argparse.ArgumentParser()
parser.add_argument('archive')
parser.add_argument('--extract-to')
args = parser.parse_args()
archive = Path(args.archive)
with ZipFile(archive) as source:
    entries = source.infolist()
    names = [item.filename for item in entries]
    if len(names) != len(set(names)):
        raise ValueError('Duplicate archive paths')
    if sum(item.file_size for item in entries) > 100_000_000:
        raise ValueError('Expanded archive exceeds the source-verification limit')
    for item in entries:
        path = PurePosixPath(item.filename)
        if path.is_absolute() or '..' in path.parts or '\\' in item.filename or stat.S_ISLNK(item.external_attr >> 16):
            raise ValueError('Unsafe archive path')
    handoff = source.read('HANDOFF_README.md').decode('utf-8')
    manifest = json.loads(source.read('SOURCE_MANIFEST.json'))
    if len(manifest['files']) != manifest['tracked_file_count']:
        raise ValueError('Manifest file count differs')
    declared = set()
    for entry in manifest['files']:
        path = entry['path']
        if path in declared or not path.startswith('tech-adivas-cashflow/'):
            raise ValueError('Invalid manifest path')
        declared.add(path)
        if hashlib.sha256(source.read(path)).hexdigest() != entry['sha256']:
            raise ValueError('Source file checksum mismatch: ' + path)
    actual = {name for name in names if name.startswith('tech-adivas-cashflow/') and not name.endswith('/')}
    if actual != declared:
        raise ValueError('Unlisted or missing source files')
    if args.extract_to:
        target = Path(args.extract_to).resolve()
        repo = Path(__file__).resolve().parent.parent
        if target == repo or repo in target.parents:
            raise ValueError('Reference extraction must be outside the school repository')
        target.mkdir(mode=0o700, parents=True, exist_ok=False)
        source.extractall(target)
    print(json.dumps({'verified_files': len(declared), 'declared_source_commit': manifest['source_commit'], 'archive_sha256': hashlib.sha256(archive.read_bytes()).hexdigest(), 'handoff_read': bool(handoff), 'extraction': args.extract_to, 'limitation': 'Checksum verification against the supplied manifest is not a remote Git attestation.'}))
