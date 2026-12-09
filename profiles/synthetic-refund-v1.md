# Synthetic refund template

This working draft applies to one simulated USD 73.00 refund on the connected
tool path `payments.refund`. It uses the [Ambit receipt v1 profile](ambit-receipt-v1.md)
for transport and the [refund claims](../test-vectors/ambit-receipt-v1/synthetic-refund.json)
and [readback](../test-vectors/ambit-receipt-v1/refund-readback.json) as fixtures.
The demo issuer, approval and result are synthetic.

## Verification inputs and scope

| Check | Required inputs | Scope of a successful check |
| --- | --- | --- |
| Published sample SHA-256 (`file-sha256`) | The original `release-v1.4.0.json` bytes and the SHA-256 independently retained from the publisher’s verification instructions. | A tamper-evident check of the download against those bytes, including whitespace and the final newline. The manifest digest inside the sample identifies a separate bundle. [Website verification guide](https://ond.cc/verify#sample) |
| CAVA local check (`cava.receipt.v1`) | The local JSON receipt with its embedded `receipt_hash`. For a local approval binding check, also supply the binding, expected action ID and IR derived from the action. | The receipt verifier recomputes the embedded digest. The binding verifier compares the expected action ID and semantic key. Issuer identity, approval authority, execution and outcome evidence require separate checks. [Published CAVA walkthrough](https://github.com/OndCo/CAVA#published-package) |
| Receiver-trusted receipt (`ambit-receipt-v1`) | A signed envelope, an independently configured `ambit-receipt-trust-v1` snapshot, and for an observed result the readback bytes located by the evidence reference. | Checks issuance within the configured identity and path, signed claims, semantic fingerprint and readback integrity. For evidence acceptance, independently verify authority records, freshness and the readback source under the receiver’s policy. Record coverage on connected tool paths. [Trust and evidence inputs](ambit-receipt-v1.md#trust-and-evidence-inputs) |

## Minimum refund claims

| Claim | Template value or rule |
| --- | --- |
| Issuer scope | Use the fixture issuer and `synthetic: true`. Configure the verifier with the synthetic issuer’s signer set and the exact permitted path. Keep synthetic trust separate from production trust. |
| Action and scope | Use `act_refund_001` as the action occurrence ID and `payments.refund` as the path. The signed semantics contain `operation: refund`, `target: refund-case-001` and the exact amount `{"value":"7300","unit":"USD","scale":"2"}`. Compute the fingerprint over the canonical semantics and path. |
| Approval state | Record `allow`, `deny` or `require_approval` at the action boundary. The approved example records `allow` with the fixture’s approver and delegation references. The receiver checks those records apply to the same action ID, fingerprint and path. A pending or denied action cannot meet the approved-refund condition. |
| Execution and result | Record the execution reference and an `observed` outcome with the readback reference and exact SHA-256. When the result is unobserved, use `unknown` with a reason and retain any known execution reference. An absent declaration is invalid. An observed claim with unavailable bytes has missing evidence. |
| Receiver record | Retain the envelope, trust snapshot identifier, result, action ID and path, approval check, and outcome evidence reference. Apply local freshness, revocation and replay checks. Keep `unknown_outcome` and `missing_evidence` open for follow-up. |

For the observed case the receiver also compares the execution reference, target,
amount and `refunded` state in the expected readback to the receipt and source
record. The signature and digest checks cover the contents of those artifacts.
Acceptance for this template requires the synthetic scope, applicable approval and
matching observed readback. For a real refund, confirm the underlying records
under a separately configured receiver policy.

## Conformance checks

Each changed-field case keeps the original signature. The untrusted-path case
has a valid signature for a path outside the supplied trust scope.

| Input or mutation | Expected verifier result | CLI exit |
| --- | --- | --- |
| Original with trust and matching readback (`valid-hybrid`) | `ok` | 0 |
| Target (`changed-target`), amount (`changed-amount`), action ID (`changed-action-id`), decision (`changed-decision`), approval state (`changed-approval-status`) or approver reference (`changed-approver`) changes | `invalid_signature` | 1 |
| Change to another allowed path (`changed-tool-path`) | `invalid_signature` | 1 |
| Receipt for a path outside the binding (`untrusted-tool-path`) or no trust input (`missing-trust`) | `untrusted_issuer` | 4 |
| Declared observed result without readback (`missing-evidence`) | `missing_evidence` | 5 |
| Readback bytes differ (`evidence-digest-mismatch`) | `digest_mismatch` | 3 |
| Verified receipt with explicit unknown result (`unknown-outcome`) | `unknown_outcome` | 6 |
| Outcome declaration absent or invalid (`missing-outcome`) | `invalid_receipt` | 2 |

The [vector instructions](../test-vectors/ambit-receipt-v1/README.md) reproduce
these cases and verify them with OSuite SDK 2.23.0.
