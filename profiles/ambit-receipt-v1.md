# Ambit receipt v1

This working draft defines a signed receipt for one action on connected tool
paths. It records what the issuer says was decided, executed and observed.
Verifiers can check who issued that record, what bytes it covers and whether
the supplied evidence matches. Assessing the authority to act and the truth of
an observation requires checking the underlying records.

See the [JSON Schema](ambit-receipt-v1.schema.json) and the
[conformance vectors](../test-vectors/ambit-receipt-v1/README.md). The
[synthetic refund template](synthetic-refund-v1.md) defines the minimum refund
claims, receiver inputs and their permitted use.

## Receipt fields

The decoded payload contains the following fields. Fixed objects are closed to
additional fields. References are nonempty, case-sensitive strings. Treat them
as opaque identifiers. An issuer and a receiver must agree on their meaning.

| Field | What it records |
| --- | --- |
| `profile` | The string `ambit-receipt-v1`. |
| `issuer`, `synthetic` | The issuer ID and a boolean identifying a synthetic example. |
| `action.id`, `action.tool_path` | The occurrence ID and its connected tool path. |
| `action.semantics` | A nonempty JSON object for the operation, target and decision-relevant inputs. Include fields such as amount and currency when they affect what the action does. |
| `action.semantic_fingerprint` | Lowercase SHA-256 hex of canonical JSON for `{"semantics": action.semantics, "tool_path": action.tool_path}`. The issuer and receiver agree on which fields describe the action. |
| `authority.delegation_ref`, `authority.approver_ref` | References to the delegated authority and approver records. Use `null` for each reference unavailable or inapplicable. |
| `decision` | `allow`, `deny` or `require_approval`, as recorded at the action boundary. |
| `execution_ref` | The execution occurrence reference, or `null` when execution was absent or unrecorded. |
| `outcome` | `{"status":"observed","evidence":{"ref":"…","sha256":"…"}}` for an outcome with a readback artifact. The digest covers the exact artifact bytes, and `execution_ref` must be present as a string. Use `{"status":"unknown","reason":"…"}` when the result is unobserved or unresolved. |
| `signers` | The ordered array of `{"algorithm":"…","keyid":"…"}` objects. |

Use exact decimal strings with an explicit unit and scale for monetary values.
For example, `{"value":"7300","unit":"USD","scale":"2"}` records an
amount of USD 73.00. Use the same semantics for fingerprint comparisons. A
legacy fingerprint may cover a different set of fields.

## Canonical bytes and signatures

The receipt is a [DSSE envelope](https://github.com/dsse-lf/dsse/blob/master/envelope.md)
with exactly three fields. `payloadType` is `application/vnd.ambit.receipt.v1+json`,
`payload` is the Base64 encoding of the canonical UTF-8 payload, and `signatures`
is an ordered array of `{"keyid":"…","sig":"…"}` objects. The envelope can
use any JSON member order or whitespace. The schema root describes the
envelope. Use `#/$defs/payload` for the decoded JSON and `#/$defs/trust` for a
trust file.

Use UTF-8 JSON without a byte order mark, duplicate object names or lone
surrogates. Keep the envelope and decoded payload within 1 MiB each and at most
64 nested objects or arrays. Canonical JSON follows
[RFC 8785](https://www.rfc-editor.org/rfc/rfc8785.html) for a restricted numeric
domain. Numbers in the payload must be integers in the inclusive range
`[-9007199254740991, 9007199254740991]`, written in minimal decimal form.
Recursively sort object names by UTF-16 code units, keep array order, use the
RFC's string escaping, and omit whitespace outside strings. Preserve Unicode
as supplied. A verifier must re-encode the decoded payload and compare its
bytes to the original before using it. Apply the same canonicalization to the
semantic fingerprint input.

Every signature covers the same [DSSE v1 pre-authentication encoding](https://github.com/dsse-lf/dsse/blob/master/protocol.md).
For `t` equal to the UTF-8 media type and `p` equal to the canonical payload
bytes, concatenate `DSSEv1`, a space, the byte length of `t`, a space, `t`,
a space, the byte length of `p`, a space, and `p`. Lengths are ASCII decimal
without leading zeros. The media type identifies this payload format.

| `algorithm` | Operation |
| --- | --- |
| `Ed25519` | Pure Ed25519 on the pre-authentication bytes. The signature is 64 bytes. |
| `ML-DSA-65` | Pure ML-DSA-65 ([FIPS 204](https://csrc.nist.gov/pubs/fips/204/final)) on the same bytes, with an empty context and no additional prehash. The signature is 3,309 bytes. |

Use canonical standard Base64 with padding when needed for payload, signatures,
and DER SubjectPublicKeyInfo (SPKI) public keys. A `keyid` is the lowercase
SHA-256 hex of the DER SPKI. Allow a single signer using either algorithm, or
the pair in order `Ed25519`, `ML-DSA-65`. The envelope signature count and
`keyid` at every index must match the protected `signers` array. Each key must
be distinct. All listed signatures must verify against one trusted binding.
The verifier must reject missing, extra, duplicate, reordered, unsupported
or invalid signatures and must never fall back to a single signature.
A receiver can require the pair even when its trust file also lists single
keys. New algorithm suites require an explicit profile rule. The
[OSuite hybrid receipt reference](../conformance/receipt/osuite-hybrid-receipt-v1.md)
describes the native OSuite wire format and its own media type.

## Trust and evidence inputs

Supply an independently chosen trust file with `profile` set to
`ambit-receipt-trust-v1` and a `bindings` array. Each binding contains `issuer`,
`synthetic`, `tool_paths` (an exact, nonempty list of allowed path IDs), and an
ordered `keys` array of `{"algorithm":"…","keyid":"…","public_key":"…"}`.
`public_key` is the DER SPKI in Base64. Exactly one binding must match the
issuer, synthetic flag, tool path and entire ordered signer list. Check that
each DER key has the listed algorithm and hashes to its `keyid`. Keep each
hybrid pair together, including during rotation. A binding grants trust for
receipt issuance within that scope.

An issuer may publish its public keys and rotation records for discovery.
Anchor the issuer ID, keys or authenticated key manifest, scope and current
policy in a separate trusted source, such as a receiver-managed configuration.
For offline verification, use that local snapshot and any required external
policy checks for validity, rotation or revocation. Receipt-supplied data never
establishes trust. The profile leaves freshness and replay checks to the
receiver's policy. Load outcome evidence from a caller-supplied map from ref
to raw bytes. The verifier never follows a reference or fetches a key.

## Verification results

Return one code. Follow this order for a signed receipt.

| Step | Code | Condition |
| --- | --- | --- |
| 1 | `invalid_receipt` | Invalid JSON, receipt type, payload encoding, canonical bytes or claim fields. An omitted outcome or malformed evidence declaration is an invalid claim. |
| 2 | `invalid_signature` | Invalid or unsupported signer configuration, a missing or malformed signature, or a single signer when the receiver requires hybrid. |
| 3 | `untrusted_issuer` | No unique matching trust binding, or a matching binding has invalid key material. |
| 4 | `unsupported_algorithm` | The verifier runtime cannot operate on a required algorithm from this profile. |
| 4 | `invalid_signature` | At least one signature fails verification. |
| 5 | `digest_mismatch` | The semantic fingerprint or the supplied evidence bytes have the wrong digest. |
| 6 | `unknown_outcome` | The verified payload explicitly records an unknown result. |
| 6 | `missing_evidence` | An observed outcome was declared and no bytes were supplied for its evidence ref. |
| 6 | `ok` | The signature set, semantic fingerprint and outcome evidence digest check out. |

At step 5, compare the evidence digest only when the receipt declares an
observed outcome and the evidence is available. Treat every code other than
`ok` as a separate result from successful verification of an observed outcome.
`unknown_outcome` still indicates that the signatures and semantic fingerprint
checked out. Return the selected format together with the code if the verifier
also handles historical formats.

## Historical formats

Select either historical mode explicitly. A failed Ambit verification never
selects a historical mode. A policy requiring hybrid signatures rejects both
historical modes with `invalid_signature`.

| Historical mode | What to check | Mapping when issuing a new Ambit receipt |
| --- | --- | --- |
| `file-sha256`, the [public synthetic release sample](https://ond.cc/sample-receipt) | Compare SHA-256 of the exact download bytes, including the final newline, against a separately obtained reference digest. A match returns `ok` for the tamper-evident file, a mismatch `digest_mismatch` and an absent reference `missing_evidence`. | Map `action.action_id`, `action.tool_name` and action details to the action ID, path and semantics. Preserve the source `approval.approval_scope.canonical_fingerprint` as a legacy reference and compute the Ambit fingerprint. Map `approval.actor_id` and `approval.decision` to the approver and decision, add the delegation only when supported, and reference the execution record. The simulated readback can be an evidence artifact with `synthetic: true`. The `integrity.proof_bundle_manifest_digest` refers to a different artifact. |
| `cava.receipt.v1` | Remove `receipt_hash`, recursively sort the remaining JSON object names, preserve array order, serialize with CAVA's JSON encoding and compare the lowercase SHA-256 hex. This is a tamper-evident local check. Missing hash, mismatch and match give `missing_evidence`, `digest_mismatch` and `ok` respectively. | Use `canonical_action` as action semantics and keep `canonical_fingerprint` as a legacy reference. Supply the path and action ID from the connected tool and its action or approval record. Map the decision and use any available authority records with the right scope. `policy_id` and `attestation_ref` can help locate those records. Provide an execution reference and evidence only when available. Otherwise record an unknown outcome. |

Historical `ok` reports a digest check. A new issuer must sign a new profile
payload with its own trusted keys. Keep the historical artifact and its check
available separately when retaining provenance.
Malformed digest strings and malformed `cava.receipt.v1` JSON return
`invalid_receipt` in their respective historical modes.
