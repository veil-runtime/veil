const Database = require('../../../../node_modules/better-sqlite3');
const prepare = Database.prototype.prepare;
let injected = false;
Database.prototype.prepare = function(sql, ...args) {
  if (!injected && /INSERT INTO execution_logs/.test(sql)) {
    injected = true;
    const start = performance.now();
    const cpu = process.cpuUsage();
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1100);
    process.stderr.write(JSON.stringify({ probe: 'logging-stall', elapsedMs: performance.now() - start,
      cpuMicros: process.cpuUsage(cpu), pid: process.pid }) + '\n');
  }
  return prepare.call(this, sql, ...args);
};
