import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { canonicalBytes } from '../../implementations/javascript/strict-json.mjs';

const output = process.argv[2];
if (!output || process.argv.length !== 3) {
  console.error('Usage: node generate.mjs <new-output-directory>');
  process.exit(2);
}

const profile = 'ambit-receipt-v1';
const payloadType = 'application/vnd.ambit.receipt.v1+json';
const evidenceRef = 'evidence:synthetic-refund-readback';
const otherTrustedPath = 'payments.refund-alternate';
const legacyFileHash = 'd696e03dc6c639dd666284a091e417e6dd870b39c33a63dd3ab93ccfbfa636ea';
const fixture = (name) => readFileSync(new URL(name, import.meta.url));
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const jsonFile = (value) => `${JSON.stringify(value, null, 2)}\n`;

function testKey(algorithm, nodeType) {
  const { publicKey, privateKey } = generateKeyPairSync(nodeType);
  const der = publicKey.export({ type: 'spki', format: 'der' });
  return { algorithm, keyid: sha256(der), public_key: der.toString('base64'), privateKey };
}

const ed = testKey('Ed25519', 'ed25519');
const ml = testKey('ML-DSA-65', 'ml-dsa-65');
const otherEd = testKey('Ed25519', 'ed25519');
const otherMl = testKey('ML-DSA-65', 'ml-dsa-65');
const hybrid = [ed, ml];
const claims = JSON.parse(fixture('./synthetic-refund.json'));
const readback = fixture('./refund-readback.json');
const legacyFile = fixture('./legacy/release-v1.4.0.json');
assert.equal(sha256(legacyFile), legacyFileHash);
const cavaFile = fixture('./legacy/cava-receipt-v1.json');

function withFingerprint({ id, semantics, tool_path }) {
  return { id, semantics, tool_path, semantic_fingerprint: sha256(canonicalBytes({ semantics, tool_path })) };
}

const observed = {
  ...claims,
  action: withFingerprint(claims.action),
  outcome: { status: 'observed', evidence: { ref: evidenceRef, sha256: sha256(readback) } },
};

function envelope(fields, keys, encode = canonicalBytes) {
  const signers = keys.map(({ algorithm, keyid }) => ({ algorithm, keyid }));
  const payload = encode({ profile, ...fields, signers });
  const type = Buffer.from(payloadType, 'utf8');
  const input = Buffer.concat([
    Buffer.from(`DSSEv1 ${type.length} `), type, Buffer.from(` ${payload.length} `), payload,
  ]);
  return {
    payloadType,
    payload: payload.toString('base64'),
    signatures: keys.map(({ keyid, privateKey }) => ({ keyid, sig: sign(null, input, privateKey).toString('base64') })),
  };
}

const edReceipt = envelope(observed, [ed]);
const hybridReceipt = envelope(observed, hybrid);
const files = new Map([
  ['refund-readback.json', readback],
  ['wrong-readback.json', Buffer.concat([readback, Buffer.from('\n')])],
  ['trust.json', jsonFile({
    profile: 'ambit-receipt-trust-v1',
    bindings: [[ed], [ml], hybrid, [otherEd, otherMl]].map((keyset) => ({
      issuer: claims.issuer,
      synthetic: true,
      tool_paths: [claims.action.tool_path, otherTrustedPath],
      keys: keyset.map(({ algorithm, keyid, public_key }) => ({ algorithm, keyid, public_key })),
    })),
  })],
]);
const cases = [];

function add(id, receipt, expected, options = {}) {
  const file = `${id}.json`;
  const format = options.format ?? profile;
  const inputs = format === profile
    ? { trust: 'trust.json', evidence: { [evidenceRef]: 'refund-readback.json' }, ...options }
    : options;
  const bytes = typeof receipt === 'string' || Buffer.isBuffer(receipt) ? receipt : jsonFile(receipt);
  files.set(file, bytes);
  cases.push({ id, receipt: file, expected, format, ...inputs });
}

function changeUnsignedPayload(receipt, change) {
  const payload = JSON.parse(Buffer.from(receipt.payload, 'base64'));
  change(payload);
  return { ...receipt, payload: canonicalBytes(payload).toString('base64') };
}

add('valid-ed25519', edReceipt, 'ok');
add('valid-ml-dsa-65', envelope(observed, [ml]), 'ok');
add('valid-hybrid', hybridReceipt, 'ok', { require_hybrid: true });

const changes = {
  target: (payload) => { payload.action.semantics.target = 'refund-case-002'; },
  amount: (payload) => { payload.action.semantics.amount.value = '7400'; },
  'action-id': (payload) => { payload.action.id = 'act_refund_002'; },
  decision: (payload) => { payload.decision = 'deny'; },
  'approval-status': (payload) => { payload.decision = 'require_approval'; },
  'tool-path': (payload) => { payload.action.tool_path = otherTrustedPath; },
  approver: (payload) => { payload.authority.approver_ref = 'approval:other'; },
};
for (const [field, change] of Object.entries(changes)) {
  add(`changed-${field}`, changeUnsignedPayload(hybridReceipt, change), 'invalid_signature');
}

add('semantic-digest-mismatch', envelope({
  ...observed,
  action: { ...observed.action, semantic_fingerprint: '0'.repeat(64) },
}, hybrid), 'digest_mismatch');
add('evidence-digest-mismatch', hybridReceipt, 'digest_mismatch', {
  evidence: { [evidenceRef]: 'wrong-readback.json' },
});
add('missing-evidence', hybridReceipt, 'missing_evidence', { evidence: {} });
add('unknown-outcome', envelope({
  ...observed,
  execution_ref: null,
  outcome: { status: 'unknown', reason: 'No outcome was observed.' },
}, hybrid), 'unknown_outcome', { evidence: {} });
add('missing-outcome', envelope({ ...observed, outcome: null }, hybrid), 'invalid_receipt');
add('missing-trust', hybridReceipt, 'untrusted_issuer', { trust: null });
add('untrusted-issuer', envelope({ ...observed, issuer: 'synthetic-other-issuer' }, hybrid), 'untrusted_issuer');
add('untrusted-tool-path', envelope({
  ...observed,
  action: withFingerprint({ ...observed.action, tool_path: 'payments.other' }),
}, hybrid), 'untrusted_issuer');
add('untrusted-synthetic-scope', envelope({ ...observed, synthetic: false }, hybrid), 'untrusted_issuer');
add('untrusted-mixed-pair', envelope(observed, [ed, otherMl]), 'untrusted_issuer');

const [edSignature, mlSignature] = hybridReceipt.signatures;
for (const [index, algorithm] of ['ed25519', 'ml-dsa-65'].entries()) {
  const signatures = structuredClone(hybridReceipt.signatures);
  const raw = Buffer.from(signatures[index].sig, 'base64');
  raw[0] ^= 1;
  signatures[index].sig = raw.toString('base64');
  add(`invalid-signature-${algorithm}`, { ...hybridReceipt, signatures }, 'invalid_signature');
}
add('missing-hybrid-signature', { ...hybridReceipt, signatures: [edSignature] }, 'invalid_signature');
add('extra-signature', { ...edReceipt, signatures: [edSignature, mlSignature] }, 'invalid_signature');
add('duplicate-signature', { ...hybridReceipt, signatures: [edSignature, edSignature] }, 'invalid_signature');
add('reordered-signatures', { ...hybridReceipt, signatures: [mlSignature, edSignature] }, 'invalid_signature');
add('hybrid-required', edReceipt, 'invalid_signature', { require_hybrid: true });
add('noncanonical-payload', envelope(observed, hybrid, (value) => Buffer.from(jsonFile(value))), 'invalid_receipt');
add('duplicate-envelope-member', jsonFile(hybridReceipt).replace('{', '{"payloadType":"other",'), 'invalid_receipt');

const fileDigest = { format: 'file-sha256', reference_sha256: legacyFileHash };
add('legacy-file', legacyFile, 'ok', fileDigest);
add('legacy-file-digest-mismatch', Buffer.concat([legacyFile, Buffer.from('\n')]), 'digest_mismatch', fileDigest);
add('legacy-file-missing-digest', legacyFile, 'missing_evidence', { format: 'file-sha256' });
add('legacy-file-hybrid-required', legacyFile, 'invalid_signature', { ...fileDigest, require_hybrid: true });
const cava = { format: 'cava.receipt.v1' };
add('legacy-cava', cavaFile, 'ok', cava);
const { receipt_hash: receiptHash, ...cavaBody } = JSON.parse(cavaFile);
assert.equal(sha256(canonicalBytes(cavaBody)), receiptHash);
add('legacy-cava-changed-target', {
  ...cavaBody,
  canonical_action: { ...cavaBody.canonical_action, target: 'refund-case-002' },
  receipt_hash: receiptHash,
}, 'digest_mismatch', cava);
add('legacy-cava-missing-hash', cavaBody, 'missing_evidence', cava);
add('legacy-cava-as-ambit', cavaFile, 'invalid_receipt');

files.set('manifest.json', jsonFile({ profile, cases }));
mkdirSync(output);
for (const [file, bytes] of files) writeFileSync(join(output, file), bytes, { flag: 'wx' });
console.log(`Generated ${cases.length} Ambit receipt conformance vectors.`);
