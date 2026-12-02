"""Verify the sealed candidate without regenerating hashes or approvals.

Run from the repository root after reading REVIEW.md. Any changed candidate or
review byte requires a new review; this verifier never updates the seal.
"""
import hashlib
import json
import pathlib
import subprocess

root = pathlib.Path.cwd()
directory = pathlib.Path('docs/release/v1-task10-stability-review')
sha = lambda path: hashlib.sha256(path.read_bytes()).hexdigest()
seal = json.loads((directory / 'seal.json').read_text())
paths = subprocess.check_output(['git', 'ls-files', '--cached', '--others', '--exclude-standard', '-z']).decode().split('\0')
paths = sorted(set(p for p in paths if p and not p.startswith(directory.as_posix()+'/')))
assert paths == sorted(seal['candidateFiles']), 'candidate membership changed'
for name, digest in seal['candidateFiles'].items():
    path = root / name
    assert path.is_file() and not path.is_symlink(), name
    assert sha(path) == digest, name
review = sorted(p.relative_to(directory).as_posix() for p in directory.rglob('*') if p.is_file() and p.name != 'seal.json')
assert review == sorted(seal['reviewFiles']), 'review artifact membership changed'
for name, digest in seal['reviewFiles'].items(): assert sha(directory / name) == digest, name
proposal = json.loads((directory / 'unsigned-proposal.json').read_text())
members = []
def visit(path):
    assert not path.is_symlink(), str(path)
    if path.is_dir():
        for child in path.iterdir(): visit(child)
    else:
        assert path.is_file(), str(path)
        members.append(path.relative_to(root).as_posix())
for prefix in proposal['proposedContext']['prefixes']: visit(root / prefix)
members += proposal['proposedContext']['required']
assert sorted(members) == sorted(f['path'] for f in proposal['proposedContext']['files'])
for record in proposal['proposedContext']['files'] + proposal['controls']:
    assert sha(root / record['path']) == record['sha256'], record['path']
for path, hashes in json.loads((directory / 'patch-inputs.json').read_text()).items():
    assert sha(root / path) == hashes['beforeSha256'], path
subprocess.run(['git', 'apply', '--check', str(directory / 'proposed.patch')], check=True)
print(json.dumps(dict(status='PASS_SEALED_UNSIGNED_CANDIDATE', candidateFiles=len(paths),
                     coreScopeMembers=len(members), controls=len(proposal['controls']),
                     reviewFiles=len(review), approvalStatus='unsigned; maintainer authorization pending')))
