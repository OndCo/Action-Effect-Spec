# OSuite hybrid receipt v1 reference profile

This additive profile illustrates portable, tamper-evident issuance evidence for
the Ambit effect layer. An effect declaration describes possible effects. A
receipt records assertions from its issuer about an observed action and its
evidence. A receipt does not grant permission, decide effect conformance or
establish a resource outcome independently. The effect spec and frozen consumer
inputs retain their published contracts.

## Portable format

This profile's minimum artifact is a JSON object with `receipt_type` equal to
`osuite.basic_receipt.v2` and a `dsse_envelope` object. Its exact media type is
`application/vnd.osuite.basic-receipt.v2+json`. The envelope has `payloadType`,
`payload` and `signatures`. The Base64 payload decodes to UTF-8 canonical JSON
with exactly two members:

- `body` is the receipt with `receipt_type`, `workspace_id`, `action_id`,
  `action_type`, `recorded_at`, `authorization`, `approval_match`, `outcome`,
  `evidence_sources` and `integrity`. The producer uses the type in the outer
  wrapper. Unknown or unconfirmed assertions retain their original state.
- `signers` is the ordered array of two objects with `alg` and `keyid`.
  Algorithms appear in the order `Ed25519`, `ML-DSA-65`.

Canonicalize recursively by sorting object member names by UTF-16 code units,
preserving array order and serializing JSON primitives as ECMAScript JSON.
Use no insignificant whitespace. Reject a decoded payload that differs from
its canonical bytes. Compute the DSSE v1 pre-authentication encoding over the
exact type and payload bytes. The encoding is the ASCII prefix `DSSEv1 `,
decimal type length, a space, type bytes, a space, decimal payload length,
a space and payload bytes. Lengths are byte counts and decimal numbers have
no leading zeros. Both signatures use these identical bytes. Use pure ML-DSA
with empty context. Each signature entry has exactly `alg`, `keyid` and
standard padded Base64 `sig`.

Trust enters independently, as an `osuite.hybrid_trust.v1` manifest with a
`pairs` array. A pair contains a `role` (`proof` for receipts) and a `keys`
array, with one `alg`, `keyid`, `spki` descriptor per algorithm in that order.
`spki` is standard padded Base64 of DER SubjectPublicKeyInfo without algorithm
parameters. The ID is the lowercase SHA-256 hex digest of that DER. Require
both IDs to match exactly one trusted published pair for the role. Embedded
signer identifiers carry no trust by themselves. Preserve trusted key
snapshots with historical files when rotating.

A verifier requires two valid signatures, rejects substituted, omitted,
duplicated or unknown algorithms and refuses a key pair that does not match its
trust input. Unsupported receipt versions are distinct from signature failures.
A successful verification establishes receipt integrity and pinned issuance.
For example, `outcome.resource_confirmation.state = "unconfirmed"` remains
unconfirmed after a successful check. Independent execution evidence, when
required, must come from its own authority. The old file SHA-256 example
demonstrates a file digest check, and CAVA's `receipt_hash` demonstrates its
separate receipt and approval-binding contract.

## Run the published vectors

[Vector recipes](receipt-vectors-v1.json) specify a synthetic legacy body,
mutations and expected results. Keys are generated at run time. Once OSuite
SDK 2.22.0 is available, use a current Node 24 LTS installation and generate
vectors locally:

```sh
osuite receipt sample --out ./receipt-examples
osuite receipt verify --file ./receipt-examples/valid.json \
  --keys ./receipt-examples/trust.json --require-hybrid
osuite receipt verify --file ./receipt-examples/changed-field.json \
  --keys ./receipt-examples/trust.json --require-hybrid
osuite receipt verify --file ./receipt-examples/legacy.json \
  --digest "$(cat ./receipt-examples/legacy-digest.txt)"
```

The CLI prints a verdict and exits 0 for valid evidence and 1 for failed
verification. New profiles can reuse the exact same recipes and expected
verdicts. The samples exercise the OSuite receipt implementation and do not
confer an Ambit badge or certify an independent consumer.
