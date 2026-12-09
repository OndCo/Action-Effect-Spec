# Ambit receipt v1 conformance vectors

These synthetic cases exercise the [receipt profile](../../profiles/ambit-receipt-v1.md).
Generate the byte fixtures with Node.js 24.6 or later with native ML-DSA-65
support. Run this from the repository root with an output directory that does
not exist yet.

```sh
node test-vectors/ambit-receipt-v1/generate.mjs ./generated-ambit-vectors
```

The generator makes fresh test-only keys in memory on every run. It writes
only public keys, receipts, evidence and a manifest. The signature and key
bytes vary across runs. Use the same run's files together. Trust the generated
key bindings for these synthetic vectors only.

`manifest.json` contains one entry per case. `receipt`, `trust` (when present)
and the values in `evidence` are filenames relative to the output directory.
The keys in `evidence` are opaque evidence refs. Read the receipt and evidence
files as raw bytes. `format` selects the verification mode, `require_hybrid`
opts into the hybrid requirement, and `reference_sha256` is the detached
reference input for the historical file mode. A missing or null `trust` means
there is no trusted key input. Compare the verifier's result code to `expected`
for each case. The [generator](generate.mjs) lists each case and expected result.

| Expected code | Coverage |
| --- | --- |
| `ok` | Ed25519, ML-DSA-65, hybrid, the historical release download, and a historical CAVA refund. |
| `invalid_signature` | A single change to action ID, tool path, target, amount, decision, approval status or approver. Also covers each hybrid signature independently, signature count and order, repeated signatures and attempted use of a single signature or legacy receipt under hybrid policy. |
| `digest_mismatch` | A signed wrong semantic fingerprint, a changed evidence file, and changes against the historical digests. |
| `missing_evidence` | Absent readback bytes, historical reference digest or CAVA receipt hash. |
| `untrusted_issuer` | Missing trust, an unknown issuer, a tool path or synthetic flag outside the binding, or a pair combined from different bindings. |
| `unknown_outcome` | An explicit unknown with valid signatures and semantic fingerprint. |
| `invalid_receipt` | A missing outcome declaration, a signed noncanonical payload, a duplicate envelope member, or a historical CAVA receipt in Ambit mode. |

The public synthetic release fixture in `legacy/` is an exact copy of the
[download](https://ond.cc/sample-receipt/release-v1.4.0.json). Its reference
SHA-256 is `d696e03dc6c639dd666284a091e417e6dd870b39c33a63dd3ab93ccfbfa636ea`.
The synthetic CAVA fixture was built with the CAVA 0.1.2 legacy receipt API.
Both historical cases exercise the tamper-evident digest checks.

## Check the vectors with the released SDK

Download [OSuite SDK 2.23.0](https://registry.npmjs.org/osuite/-/osuite-2.23.0.tgz)
to your working directory. Check the archive against the pinned SHA-256 and run
the verifier with Node.js 24 and ML-DSA-65 support. This procedure was tested on
Node.js 24.22.0.

```sh
printf '%s  %s\n' b8f61f0830a4198eb1db76b7ce7f33c64eb7331098e69d91df2b9f8685362f3c osuite-2.23.0.tgz | shasum -a 256 -c - &&
  tar -xzf osuite-2.23.0.tgz
node test-vectors/ambit-receipt-v1/check.mjs package/cli.js ./generated-ambit-vectors
```

The checker prints each vector’s result and exit code. The checker exits 0 when
all results match. It uses the caller’s local trust and evidence files for each
vector.
