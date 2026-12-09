import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';

const [cli, vectorDirectory] = process.argv.slice(2);
if (!cli || !vectorDirectory || process.argv.length !== 4) {
  console.error('Usage: node check.mjs <sdk-cli.js> <vector-directory>');
  process.exit(2);
}

const directory = resolve(vectorDirectory);
const manifest = JSON.parse(readFileSync(join(directory, 'manifest.json'), 'utf8'));
assert.equal(manifest.profile, 'ambit-receipt-v1');
assert.ok(manifest.cases.length > 0, 'expected at least one vector');

const exits = {
  ok: 0,
  invalid_signature: 1,
  invalid_receipt: 2,
  digest_mismatch: 3,
  untrusted_issuer: 4,
  missing_evidence: 5,
  unknown_outcome: 6,
};
const temporary = mkdtempSync(join(tmpdir(), 'ambit-check-'));
const mapFile = join(temporary, 'evidence-map.json');
try {
  for (const vector of manifest.cases) {
    const args = [resolve(cli), 'receipt', 'verify', vector.receipt, '--format', vector.format];
    if (vector.trust) args.push('--trust', vector.trust);
    if (vector.require_hybrid) args.push('--require-hybrid');
    if (vector.reference_sha256) args.push('--digest', `sha256:${vector.reference_sha256}`);
    if (Object.keys(vector.evidence ?? {}).length) {
      const map = Object.fromEntries(
        Object.entries(vector.evidence).map(([ref, file]) => [ref, relative(temporary, join(directory, file))]),
      );
      writeFileSync(mapFile, JSON.stringify(map));
      args.push('--evidence-map', mapFile);
    }
    const result = spawnSync(process.execPath, args, { cwd: directory, encoding: 'utf8' });
    assert.ifError(result.error);
    assert.equal(result.status, exits[vector.expected], `${vector.id}: ${result.stdout}${result.stderr}`);
    assert.deepEqual(JSON.parse(result.stdout), { format: vector.format, code: vector.expected }, vector.id);
    console.log(`${vector.id}: ${vector.expected} (exit ${result.status})`);
  }
} finally {
  rmSync(temporary, { recursive: true, force: true });
}
