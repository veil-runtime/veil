"""Read-only verification of Task 12 against the original Task 10 seal."""
import hashlib
import json
import pathlib
import subprocess
import sys

root = pathlib.Path.cwd()
original = root / 'docs/release/v1-task10-stability-review'
adoption = root / 'docs/release/v1-task12-governance-adoption'
sha = lambda path: hashlib.sha256(path.read_bytes()).hexdigest()
load = lambda path: json.loads(path.read_text())
receipt_path = adoption / 'authorization-receipt.json'
assert sha(receipt_path) == 'b895533872645b04c7e05ffd6b4a295ab715b660e45f670ba61591ab7bf4f530'
receipt = load(receipt_path)
assert receipt['reviewer'] == {'name': 'Mustapha Keraan', 'identity': 'https://github.com/mustaphakeraan-OR'}
assert receipt['decision'] == 'approve' and receipt['recordedDate'] == '2026-12-02'
for name, digest in receipt['bindings'].items():
    assert sha(original / name) == digest, name
seal = load(original / 'seal.json')
proposal = load(original / 'unsigned-proposal.json')
inputs = load(original / 'patch-inputs.json')
assert receipt['sealedSites'] == proposal['sites']
assert receipt['sealedControls'] == proposal['controls']
paths = subprocess.check_output(['git', 'ls-files', '--cached', '--others', '--exclude-standard', '-z']).decode().split('\0')
paths = {p for p in paths if p and not p.startswith('docs/release/v1-task10-stability-review/')
         and not p.startswith('docs/release/v1-task12-governance-adoption/')}
assert paths == set(seal['candidateFiles']), 'candidate membership changed outside adoption evidence'
for name, digest in seal['candidateFiles'].items():
    path = root / name
    assert path.is_file() and not path.is_symlink(), name
    if name not in inputs:
        assert sha(path) == digest, name
review_paths = {p.relative_to(original).as_posix() for p in original.rglob('*') if p.is_file() and p.name != 'seal.json'}
assert review_paths == set(seal['reviewFiles'])
for name, digest in seal['reviewFiles'].items():
    assert sha(original / name) == digest, name
manifest = load(root / 'tools/quality-governance-approvals.json')
core = [r for r in manifest['approvals'] if r['context'] == 'core-v1-hardening']
assert len(core) == 7
for site, record in zip(proposal['sites'], core):
    assert (record['path'], record['anchor'], record['kind'], record['fileSha256']) == (
        site['path'], site['candidateAnchor'], site['kind'], site['fileSha256'])
    assert record['reviewer'] == receipt['reviewer']
    assert record['decision'] == receipt['decision']
    assert record['approvedAt'] == receipt['recordedDate']
    assert sha(root / site['path']) == site['fileSha256']
assert 'LEGITIMATE_NON_CAPABILITY_EXECUTE' in core[-1]['rationale']
for name, hashes in inputs.items():
    if name == 'tools/quality-governance-approvals.json':
        unsigned = load(root / name)
        for record in unsigned['approvals']:
            if record['context'] == 'core-v1-hardening':
                record.update(reviewer={'name': None, 'identity': None}, decision=None, approvedAt=None)
        raw = (json.dumps(unsigned, indent=2, ensure_ascii=False) + '\n').encode()
        assert hashlib.sha256(raw).hexdigest() == hashes['draftSha256'], name
    else:
        assert sha(root / name) == hashes['draftSha256'], name
context = next(c for c in manifest['contexts'] if c['name'] == 'core-v1-hardening')
assert context == {k: proposal['proposedContext'][k] for k in ['name', 'scope', 'files']}
members = []
def visit(path):
    assert not path.is_symlink(), str(path)
    if path.is_dir():
        for child in path.iterdir():
            visit(child)
    else:
        assert path.is_file(), str(path)
        members.append(path.relative_to(root).as_posix())
for prefix in proposal['proposedContext']['prefixes']:
    visit(root / prefix)
members += proposal['proposedContext']['required']
assert sorted(members) == sorted(f['path'] for f in context['files']) and len(members) == 140
for record in context['files'] + proposal['controls']:
    assert sha(root / record['path']) == record['sha256'], record['path']
if '--committed-core' in sys.argv:
    missing_or_changed = []
    for record in context['files']:
        result = subprocess.run(['git', 'show', 'HEAD:' + record['path']], capture_output=True)
        if result.returncode or hashlib.sha256(result.stdout).hexdigest() != record['sha256']:
            missing_or_changed.append(record['path'])
    assert not missing_or_changed, 'HEAD lacks matching sealed implementation: ' + ', '.join(missing_or_changed)
base = proposal['comparisonBase']
base_json = lambda path: json.loads(subprocess.check_output(['git', 'show', base + ':' + path]))
old_manifest = base_json('tools/quality-governance-approvals.json')
assert manifest['approvals'][:12] == old_manifest['approvals']
assert manifest['contexts'][:1] == old_manifest['contexts']
for ui_context in old_manifest['contexts']:
    for record in ui_context['files']:
        assert sha(root / record['path']) == record['sha256'], record['path']
key = lambda s: (s['path'], s['anchor'], s['kind'])
retired = {(s['path'], s['originalAnchor'], s['kind']) for s in proposal['sites']}
old_baseline = base_json('tools/quality-governance-baseline.json')
baseline = load(root / 'tools/quality-governance-baseline.json')
assert baseline['sites'] == [s for s in old_baseline['sites'] if key(s) not in retired]
assert len(baseline['sites']) == 24
assert sha(original / 'evidence/final-quality.log') == receipt['trustedBase']['originalQualityEvidenceSha256']
print(json.dumps({'status': 'PASS_EXACT_AUTHORIZED_ADOPTION', 'coreSites': 7,
    'coreScopeMembers': 140, 'incomingControls': 13, 'retainedLegacy': 24,
    'retainedUI': 12, 'inventoryTarget': 43, 'changedGovernanceFiles': 5,
    'onlyDraftDeviation': 'Seven reviewer/decision/date records completed from receipt',
    'sourceAndOriginalEvidenceUnchanged': True, 'trustedBranchAdoption': 'pending'}))
