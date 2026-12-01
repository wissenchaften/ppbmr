# Coding Standards

Judgement-call standards enforced during `/code-review` (tooling-enforced rules live in `eslint.config.js`, `.prettierrc`, and `tsconfig.json`).

## Validation & Seams (ADR-0001)

- Centralize Zod schemas, normalizers, and `ValidationResult` helpers in `src/lib/schemas/`. Avoid duplicating normalization or `parseWithSchema` + `try/catch` boilerplate across UI components.
- Consume typed schema outputs directly in callers and server handlers; never cast validated payloads to `Record<string, unknown>` to work around schema types.
- Server functions (`createServerFn`) validate both inputs and structured outputs via `parseWithSchema` (never `.parse()` on untrusted or external payloads without converting to friendly Indonesian `Error` messages).
- External/LLM JSON responses must use a safe JSON parser and partial per-field sanitization so one malformed field never breaks valid fields or throws raw `SyntaxError`.

## UI Form & Error Feedback

- Surface validation failures in Indonesian both via `toast.error(result.message)` and inline field feedback (`aria-invalid` + `role="alert"`) using `result.fieldErrors`; clear field errors when the user edits the field.
- Never silently fall back to previous values or `null` when a user clears a required field or submits malformed contacts/URLs (strict fail-fast).

## Testing & Verification

- Keep tests deterministic: pin `Date` (`vi.useFakeTimers({ toFake: ["Date"] })`) whenever testing time-of-day logic such as `parseWorkshopOpenStatus`.
- Keep changes scoped per ticket; avoid mixing unrelated cache invalidation or copy edits into an unrelated diff.
- Environment note: this workspace runs on Windows PowerShell 5.1 (`;` instead of `&&` in direct shell commands; `Select-String` instead of `rg`).
