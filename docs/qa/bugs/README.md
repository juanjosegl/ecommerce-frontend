# Defect log

Defects found while building the automated suites (2026-12-01). Each one is reproduced by an automated test that is marked as an **expected failure** (`it.failing` in Jest, `test.fail()` in Playwright) and tagged with its ID. CI stays green while the defect exists; when someone fixes it, that test turns red and tells them to remove the marker, so it becomes a permanent regression test.

| ID | Title | Severity | Priority | Component | Detected by |
|---|---|---|---|---|---|
| [BUG-001](BUG-001.md) | Deactivated users can still log in and keep using their session | High | P1 | Backend · Auth | API |
| [BUG-004](BUG-004.md) | Checkout shows an outdated price; the customer is charged a different total | High | P1 | Frontend · Checkout | E2E |
| [BUG-002](BUG-002.md) | Email addresses are case-sensitive: duplicate accounts and failed logins | Medium | P2 | Backend · Auth | API |
| [BUG-003](BUG-003.md) | "An admin cannot demote or deactivate themselves" is enforced only in the UI | Medium | P2 | Backend · Users | API |
| [BUG-007](BUG-007.md) | Deleting a category that has products fails with 500, and the panel says "Categoría eliminada" | Medium | P2 | Backend + Frontend · Categories | API + E2E |
| [BUG-005](BUG-005.md) | Renaming a product or category to an existing name returns 500 | Medium | P3 | Backend · Products, Categories | API |
| [BUG-009](BUG-009.md) | Deleted (inactive) products are still served by the public product endpoint | Medium | P3 | Backend · Products | API |
| [BUG-006](BUG-006.md) | Unknown `categoryId` / `parentId` returns 500 instead of a validation error | Low | P3 | Backend · Products, Categories | API |
| [BUG-010](BUG-010.md) | The "Cliente" demo account on the login page does not exist in a fresh environment | Low | P3 | Seed + Frontend | E2E |
| [BUG-008](BUG-008.md) | Non-numeric `threshold` on the low-stock report returns 500 | Low | P4 | Backend · Inventory | API |

## Severity and priority

| Severity | Meaning |
|---|---|
| Critical | Data loss, security breach or the main flow (buy) is blocked for everyone. |
| High | Wrong money, broken access control, or a main flow broken for a group of users. |
| Medium | A feature misbehaves or misleads, with a workaround. |
| Low | Cosmetic, robustness or edge-case issue with little user impact. |

Priority (P1 = fix before the next release … P4 = fix when convenient) also weighs how visible the defect is and how cheap the fix is.

## Report template

Every report follows the same structure: header table (severity, priority, status, component, build, environment, detecting test), summary, preconditions, numbered steps, expected result, actual result with evidence, impact, root-cause analysis with file and line references, suggested fix, and the regression test that guards it.

## Notes

- All defects were reproduced on a local environment built from the repositories (`main` of both repos on 2026-12-01). None was reproduced against production, so that no test data was written there.
- The root-cause sections point at the code, but the defects were deliberately left unfixed: fixing is out of scope for this QA pass, and the expected-failure tests show exactly when each one gets fixed.
