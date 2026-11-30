# Task 2 Report: Contratos do formulario, do prompt e do Airtable

## What I Implemented

- Extended `scripts/validate-delivery.mjs` with the contract checks required by the brief, while preserving all scaffold checks from Task 1.
- Created `configs/form.md` with the required form path, labels, field names, types, and required flags.
- Created `configs/triage-prompt.md` with the exact prompt text and JSON schema required by the brief.
- Created `configs/airtable-schema.md` with the required base, table, field list, status values, views, and token scopes.

## Tests

### RED

Command:

```powershell
node scripts/validate-delivery.mjs
```

Observed output:

```text
missing configs/form.md
missing configs/triage-prompt.md
missing configs/airtable-schema.md
```

Exit code: `1`

### GREEN

Command:

```powershell
node scripts/validate-delivery.mjs
```

Observed output:

```text
scaffold ok
```

Exit code: `0`

### Final Validation Before Commit

Command:

```powershell
node scripts/validate-delivery.mjs
```

Observed output:

```text
scaffold ok
```

Exit code: `0`

## Files Changed

- `configs/form.md`
- `configs/triage-prompt.md`
- `configs/airtable-schema.md`
- `scripts/validate-delivery.mjs`
- `.superpowers/sdd/task-2-report.md`

## Self-Review

- Confirmed the validator still includes the original scaffold checks and now also enforces the three new contracts.
- Confirmed the form contract includes `/form/chamado` and the four required fields `name`, `email`, `subject`, and `message`.
- Confirmed the prompt contract includes the exact routing enums, `draft_reply`, `confidence`, and the rule that requester email must stay out of the model input.
- Confirmed the Airtable contract includes the required base, table, fields, six status values, four views, and limited token scopes.
- Checked IDE lints for the changed files; no linter errors were reported.
- Ran `git diff --check`; no whitespace or patch-format issues were reported.

## Concerns

- The RED phase failed on all three missing contract files at once. The brief only named `missing configs/form.md` as the expected first failure, but the observed result is still correct for the missing-contract state and does not affect GREEN validation.
