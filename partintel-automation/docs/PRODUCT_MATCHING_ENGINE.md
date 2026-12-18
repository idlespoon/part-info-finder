# Product Matching Engine — Build 0.1.3

Canonical products, supplier listings, and supplier offers are separate records. One manufacturer product may have many listings and offers.

## Classifications

| Classification | Meaning |
|----------------|---------|
| `EXACT_IDENTIFIER_MATCH` | Same normalized manufacturer and manufacturer part number |
| `VERIFIED_CROSS_REFERENCE` | A human reviewer recorded the cross-reference |
| `SPECIFICATION_SUPPORTED_CANDIDATE` | Specifications support a candidate match; identifiers are incomplete or not identical |
| `POSSIBLE_MATCH` | Weak similarity only |
| `INSUFFICIENT_INFORMATION` | Not enough identifiers or comparable specifications |
| `CONFLICTING_SPECIFICATIONS` | Comparable records disagree on a technical field |

## Rules

- Matching keys may ignore spaces and hyphens. Stored part numbers keep original characters and precision.
- Specification conflicts are reported. They are not silently reconciled.
- AI may later suggest candidates. Build 0.1.3 keeps AI requests at 0.
- Deterministic helpers and AI must not certify compatibility.
- Manufacturer specifications are never fabricated to complete a match.

## Review

Conflicts, exact matches, and unresolved listings enter the product verification queue as `REVIEW_REQUIRED` or `UNVERIFIED`. Only an authorized human reviewer may set `VERIFIED` or `REJECTED`.
