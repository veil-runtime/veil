import subprocess, pathlib, json, sys
root = pathlib.Path(__file__).resolve().parents[4]
mode, count = sys.argv[1], int(sys.argv[2])
results = []
for i in range(count):
    cmd = ['node']
    if mode == 'stall': cmd += ['--require', str(pathlib.Path(__file__).with_name('logging-stall.cjs'))]
    cmd += ['--test', '--test-isolation=none', '--test-name-pattern=2.0: cleanup failure preserves', '.tmp/test-build/test/execution-integration.test.js']
    r = subprocess.run(cmd, cwd=root, capture_output=True, text=True)
    pathlib.Path(f'/tmp/veil-task10-{mode}-{i+1}.log').write_text(r.stdout+r.stderr)
    results.append(r.returncode)
print(json.dumps({'mode':mode,'runs':count,'exitCodes':results}))
