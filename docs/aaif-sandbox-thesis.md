# Ambit receipt project — AAIF Sandbox thesis

## Problem and intended users

When an agent requests a refund, deployment, or data export, a reviewer needs to know which action was considered, what decision was made before execution, and what evidence became available afterward. Logs from different runtimes capture different parts of that sequence. They can be difficult to compare when a tool request changes after approval or a timeout leaves the outcome unknown.

Ambit is developing a portable, tamper-evident action receipt for use on connected tool paths. It records the pre-action decision to allow, deny, or route an action for approval. It binds the decision to the action under consideration and distinguishes an observed dispatch from available outcome evidence. Runtime and gateway developers can emit receipts. Evidence recipients and independent verifier authors can check them offline using their own trust inputs and retain an explicit unknown outcome when evidence is unavailable. A common format gives those teams shared inputs for interoperability tests even before there is documented production adoption.

## Fit and scope

AAIF brings agent infrastructure and open protocols into neutral governance. Ambit contributes an interoperable format for checking action evidence across implementations. MCP connects applications to tools and data. A2A exchanges messages and task artifacts between agents. Ambit will explore correlating a receipt with an MCP tool call and carrying a receipt reference in an A2A task artifact. An agentgateway example could exercise synthetic pre-action decisions on connected tool paths. These are proposed interoperability exercises. [AAIF projects](https://aaif.io/projects) · [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol) · [A2A specification](https://github.com/a2aproject/A2A)

The contribution covers the open receipt specification and schema, synthetic conformance vectors and expected results, and an offline reference verifier with the documentation and tests needed to run it. The initial profile covers action binding, the pre-action decision, issuer trust, and available dispatch and outcome evidence on connected tool paths. OSuite’s commercial products, hosted services, and brand are outside the contribution. Trace-level interception is a roadmap investigation.

## Public evidence today

Ond has published the Ambit receipt v1 working draft and schema, a synthetic refund template, a pinned receipt vector bundle, and an offline verification walkthrough. The public MIT-licensed `osuite` npm release `2.23.0` can verify the fixed Ed25519 + ML-DSA-65 signed synthetic example locally. The published examples include a changed target, absent trust or outcome evidence, and an explicitly unknown outcome. A separate website sample can be checked against its published SHA-256 digest. The public Action Effect Bench provides related action-effect conformance materials. These artifacts establish technical viability and give prospective implementers reproducible starting points. [Receipt draft](https://ond.cc/spec#receipt-draft) · [Offline verification](https://ond.cc/verify) · [Sample](https://ond.cc/sample-receipt) · [Action Effect Bench](https://github.com/OndCo/Action-Effect-Bench) · [npm release](https://www.npmjs.com/package/osuite/v/2.23.0)

## Maintenance and governance

Jason Wang ([jw-ond](https://github.com/jw-ond), CEO & Founder, OSuite) is the initial maintainer. The project will publish its contribution and committer process and open a dedicated repository for the scoped assets. On admission it will adopt the LF technical charter, establish a technical steering committee, and transfer the agreed project marks and assets to LF. The committee will record technical decisions publicly, publish minimum standards for code review, documentation, conformance tests, and releases, and invite maintainers from issuer, verifier, and evidence-recipient communities. Normative changes will carry test vectors and expected results. Sandbox status is not an endorsement.

## First 12 months

- **Months 0–3.** Freeze a versioned baseline and run instructions for an offline verifier that uses the pinned synthetic vectors. Publish conformance results for allow, deny, approval routing, changed action parameters, and missing outcome evidence.
- **Months 4–6.** Seek an independently maintained implementation and a second organization contributing commits. Run a two-way synthetic exchange and publish the results. Review release cadence, contributor participation, and the evidence required for Growth at the six-month TC checkpoint.
- **Months 7–12.** Pursue documented production use by at least two unaffiliated organizations and show contributions from at least two organizations over the preceding six months. Maintain named committers and a published acceptance process. With a TC sponsor, prepare a growth plan that defines the project’s criteria for Impact. Target a Growth application within 12 months of Sandbox admission, with the evidence above as the basis for graduation.
