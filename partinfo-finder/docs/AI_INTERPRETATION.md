# AI Interpretation Service — Build 0.3.1

## Shape

`getAiProvider()` returns a provider-independent interpreter.

| Mode | When | Cost |
|------|------|------|
| `demo` | Default | `$0.00` estimated |
| `paid` | Only if `PARTINTEL_AI_MODE=paid` **and** `PARTINTEL_PAID_AI_AUTHORIZED=true` | Unknown until a provider reports usage |

Paid mode is refused otherwise.

## Output contract

Schema version `0.3.1`, validated with Zod. Schema `0.3.0` remains accepted for stored sessions.

Extracted fields include probable category, manufacturer markings, candidate part numbers, visible dimensions, material characteristics, equipment application, operating requirements, and missing critical information.

Every field is tagged as extracted/user-provided source information or an AI hypothesis.

## Demo interpreter

The demonstration interpreter:

- extracts part numbers, manufacturer names, categories, and dimensions from user text, dedicated dimension input, and document text
- records uploaded photographs as private evidence
- does **not** invent markings from image pixels
- asks the user to type visible stamps or add a closer photo
- re-reads clarification answers for part numbers, manufacturers, categories, and dimensions

## Matching rules

- Exact documented match requires a full documented part number
- Partial numbers can support a candidate, but they are not exact matches
- Manufacturer mismatch prevents an exact-match classification
- Compatibility is verified only for a documented exact match on a verified catalog record

## Forbidden

The interpreter must not write catalog specs, prices, inventory, delivery times, or compatibility certifications. AI hypotheses stay labeled as hypotheses.
