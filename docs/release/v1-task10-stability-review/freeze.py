"""Prepare unsigned review data; never write protected governance inputs.

Run from the repository root. Temporary proposed files are for review tests only.
The historical Task 9 patch supplies the already reviewed scope/test scaffolding.
"""
import difflib
import hashlib
import json
import pathlib
import subprocess
import tempfile

root = pathlib.Path.cwd()
out = root / 'docs/release/v1-task10-stability-review'
base = 'be9d158643209324137ec3ca8474edeb6af4db61'
old = root / 'docs/release/v1-task9-adoption-review'
sha = lambda data: hashlib.sha256(data).hexdigest()
read = lambda p: (root / p).read_text()
dump = lambda value: json.dumps(value, indent=2, ensure_ascii=False) + '\n'
protected = ['tools/quality-governance.mjs', 'tools/quality-governance-baseline.json',
             'tools/quality-governance-approvals.json', 'tools/quality-governance.test.mjs']
preimages = {p: sha((root / p).read_bytes()) for p in protected}
for path in protected:
    assert sha(subprocess.check_output(['git', 'show', base+':'+path])) == preimages[path], path
paths = subprocess.check_output(['git', 'ls-files', '--cached', '--others', '--exclude-standard', '-z']).decode().split('\0')
paths = sorted(set(filter(None, paths)))
node = r'''
import { inspectTree, inspectSource } from './tools/quality-governance.mjs';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const paths = JSON.parse(readFileSync(0, 'utf8'));
const current = await inspectTree(paths, p => readFileSync(p, 'utf8'));
const original = {};
for (const p of ['src/runtime/execution/governed-value.ts', 'src/runtime/jobs/job-manager.ts', 'src/runtime/operator-runtime.ts']) {
  original[p] = await inspectSource(p, execFileSync('git', ['show', 'BASE:'+p], {encoding:'utf8'}));
}
console.log(JSON.stringify({current, original}));
'''.replace('BASE', base)
scan = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', node], input=json.dumps(paths).encode()))
p = json.loads((old / 'unsigned-proposal.json').read_text())
prior = json.loads((old / 'unsigned-proposal.json').read_text())
for path in sorted({s['path'] for s in p['sites']}):
    sites = [s for s in p['sites'] if s['path'] == path]
    findings = [s for s in scan['current']['findings'] if s['path'] == path]
    assert len(sites) == len(findings)
    for site, finding in zip(sites, findings):
        assert site['kind'] == finding['kind']
        assert any(f['anchor'] == site['originalAnchor'] and f['kind'] == site['kind'] for f in scan['original'][path])
        site.update(candidateAnchor=finding['anchor'], line=finding['line'], column=finding['column'],
                    fileSha256=sha((root / path).read_bytes()))
        site['decision'] = 'pending-maintainer-review'
assert p['sites'][-1]['proposedClassification'] == 'LEGITIMATE_NON_CAPABILITY_EXECUTE'
p['controls'] += [dict(path='test/adversarial-qualification.test.ts', group='adversarial-regressions'),
                  dict(path='test/execution-integration.test.ts', group='task10-timing-fixture-correction')]
for control in p['controls']:
    control.update(sha256=sha((root / control['path']).read_bytes()), decision='pending-maintainer-review')
assert len(p['controls']) == 13
members = []
def visit(path):
    assert not path.is_symlink(), str(path)
    if path.is_dir():
        for child in sorted(path.iterdir()): visit(child)
    else:
        assert path.is_file(), str(path)
        members.append(path.relative_to(root).as_posix())
for prefix in p['proposedContext']['prefixes']: visit(root / prefix)
members += p['proposedContext']['required']
members = sorted(members)
assert len(members) == len(set(members))
p['proposedContext']['files'] = [dict(path=f, sha256=sha((root / f).read_bytes())) for f in members]
assert len(members) == 140
p['supersedes'] = 'Task 9 unsigned draft; historical approval fields confer no Core trust'
p['comparisonBase'] = base
out.mkdir(exist_ok=True)
(out / 'unsigned-proposal.json').write_text(dump(p))

stage = pathlib.Path(tempfile.mkdtemp(prefix='veil-task10-proposed-'))
# Reconstruct the historical proposed scope/tests in a separate directory.
old_inputs = json.loads((old / 'patch-inputs.json').read_text())
for path, hashes in old_inputs.items():
    assert sha((root / path).read_bytes()) == hashes['beforeSha256'], path
    target = stage / path
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes((root / path).read_bytes())
subprocess.run(['patch', '--batch', '-p1', '-d', str(stage), '-i', str(old / 'proposed.patch')], check=True, stdout=subprocess.DEVNULL)
manifest = json.loads(read('tools/quality-governance-approvals.json'))
historical_manifest = json.loads((stage / protected[2]).read_text())
manifest['contexts'].append({k: p['proposedContext'][k] for k in ['name', 'scope', 'files']})
for site, previous in zip(p['sites'], historical_manifest['approvals'][12:]):
    record = dict(previous)
    record.update(path=site['path'], anchor=site['candidateAnchor'], kind=site['kind'], fileSha256=site['fileSha256'])
    if site['id'] == 'G6':
        record['rationale'] += ' Cleanup finally releases a settled reservation even if host listener removal throws; reservationHeld prevents double release and pendingWork retains unsettled work.'
    if site['id'] == 'G7':
        record['rationale'] = 'G7: LEGITIMATE_NON_CAPABILITY_EXECUTE. The unchanged strategy call returns an ExecutionPlan before public executePlan. The enclosing class identity changed with cleanup/version validation fixes; no planning authority changed.'
    assert record['reviewer'] == {'name': None, 'identity': None}
    assert record['approvedAt'] is None and record['decision'] is None
    manifest['approvals'].append(record)
(stage / protected[2]).write_text(dump(manifest))
tests = (stage / protected[3]).read_text()
for before, after in zip(prior['sites'], p['sites']):
    tests = tests.replace(before['candidateAnchor'], after['candidateAnchor'])
(stage / protected[3]).write_text(tests)
doc = 'docs/contributing/quality-harness.md'
(stage / doc).write_text(read(doc) + '''

## Core v1 unsigned governance candidate

Task 10's repository review artifacts in docs/release/v1-task10-stability-review/
supersede the Task 9 unsigned draft. The proposed core-v1 scope binds all files
under src/ and test/, including ignored and untracked files, plus nine required
package/build/license inputs. It has 140 exact-hash members. Seven fresh Core
records are unsigned and deliberately rejected by the production parser.
G1–G6 remain governed machinery; G7 remains LEGITIMATE_NON_CAPABILITY_EXECUTE,
reasoning to an ExecutionPlan. Thirteen incoming controls require human review:
the previous twelve plus the integration timing-fixture correction. Four proposed
governance-control edits separately require authorization (seventeen total).
The twelve existing UI approvals/context and remaining 24 legacy records are
retained. The frozen 31-identity historical whitelist, parser and trust rules
remain unchanged. No candidate approval can authorize itself. The comparison
base stays be9d158643209324137ec3ca8474edeb6af4db61 even after adoption.
Linux x64 on Node 24.18.1 is the qualified support proposal; the broader package
engines range is not a claim of qualification on all versions or platforms.
Actual reviewer identities, decisions, dates, per-control acceptance, support
and compatibility decisions, and authorization of the exact signed diff remain
the maintainer's responsibility. This draft is review data, not an approval.
''')
changes = protected + [doc]
diff = []
inputs = {}
for path in changes:
    draft = (stage / path).read_text()
    diff += difflib.unified_diff(read(path).splitlines(keepends=True), draft.splitlines(keepends=True),
                                fromfile='a/'+path, tofile='b/'+path)
    inputs[path] = dict(beforeSha256=sha((root / path).read_bytes()), draftSha256=sha((stage / path).read_bytes()))
(out / 'proposed.patch').write_text(''.join(diff))
(out / 'patch-inputs.json').write_text(dump(inputs))

# Independent comparisons against the unchanged scanner and exact raw bytes.
baseline = json.loads(read(protected[1]))
next_baseline = json.loads((stage / protected[1]).read_text())
retired = {s['originalAnchor'] for s in p['sites']}
assert len(retired) == 7
assert next_baseline['sites'] == [s for s in baseline['sites'] if s['anchor'] not in retired]
assert len(next_baseline['sites']) == 24
ui = json.loads(read(protected[2]))
assert manifest['contexts'][:-1] == ui['contexts']
assert manifest['approvals'][:12] == ui['approvals']
for context in ui['contexts']:
    for f in context['files']: assert sha((root / f['path']).read_bytes()) == f['sha256'], f['path']
key = lambda s: (s['path'], s['anchor'], s['kind'])
assert sorted(map(key, scan['current']['findings'])) == sorted(map(key, next_baseline['sites'] + manifest['approvals']))
assert not any(s['anchor'] in retired for s in scan['current']['findings'])
original_scanner = read(protected[0])
proposed_scanner = (stage / protected[0]).read_text()
scope_start = original_scanner.index('const scopes = {')
assert proposed_scanner[:scope_start] == original_scanner[:scope_start]
assert proposed_scanner[proposed_scanner.index('const keys = '):] == original_scanner[original_scanner.index('const keys = '):]
for path in protected: assert sha((root / path).read_bytes()) == preimages[path]
verify = r'''
import assert from 'node:assert/strict';
import { parseApprovals } from 'PROPOSED_SCANNER';
import { readFileSync } from 'node:fs';
assert.throws(() => parseApprovals(readFileSync(process.argv[1], 'utf8'), 'unsigned'), /invalid or duplicate approval record/);
'''
verify = verify.replace('PROPOSED_SCANNER', (stage / protected[0]).as_uri())
subprocess.run(['node', '--input-type=module', '-e', verify, str(stage / protected[2])], check=True)
subprocess.run(['git', 'apply', '--check', str(out / 'proposed.patch')], check=True)
result = dict(status='PASS_UNSIGNED_STRUCTURAL_REVIEW', comparisonBase=base,
              sourcePairsVerified=7, controlFilesVerified=13, coreScopeMembersVerified=len(members),
              inventory=dict(total=43, retainedLegacy=24, replacementCore=7, existingUI=12, obsoleteIdentitiesAbsent=7),
              uiRecordsAndContextUnchanged=True, uiContextHashesVerified=True,
              frozenWhitelistAndExecutionRulesUnchanged=True, trustedBaseAndParserImplementationUnchanged=True,
              unsignedDraftRejectedByProductionParser=True, protectedPreimageHashesStillMatch=True,
              g7='LEGITIMATE_NON_CAPABILITY_EXECUTE', draftPatchSha256=sha((out / 'proposed.patch').read_bytes()),
              unsignedProposalSha256=sha((out / 'unsigned-proposal.json').read_bytes()),
              patchInputsSha256=sha((out / 'patch-inputs.json').read_bytes()))
(out / 'validation.json').write_text(dump(result))
print(dump(dict(validation=result, stage=str(stage))))
