# AGENTS.md: Seed @ HackStage 2026

Non-stop build: **Sat 12 Dec 10:00 → Sun 13 Dec 10:00** (submission deadline). Demo live from 11:00.
**Single goal: the demo path works end-to-end in the app, on the phones.** Anything else is optional.

## Monorepo

| Folder | What | Stack | Owner (human) |
|---|---|---|---|
| `web/` | Server + web studio: video engine, queue, FFmpeg, AI, JSON API for the app | Laravel + Inertia + Vue + Tailwind | **W** |
| `app/` | Seed mobile app (artist + fan roles) | React Native (Expo, TypeScript), created from the public `create-expo-app` template | **M** |
| `plan/` | The plan, in Romanian. **No code here.** | Markdown | both |

Commands (fill in once the projects exist):
- web (run inside `web/`): install `composer setup` · dev `npm run dev` (Herd serves `http://seed.test` after `herd link seed`) · test `php artisan test && npm run types:check && npm run check` · build `npm run build` · queue worker `<...>` · deploy `<...>`
- app: install `<...>` · dev `<...>` · typecheck/test `<...>` · local builds `<...>`

### Which plan file to read
- Everyone: `plan/README.md` (non-negotiable rules), `plan/01-ce-construim.md` (scope levels, demo path).
- Timeline, checkpoints, cut order: `plan/07-program-pe-ore.md`.
- **Contract between W and M**: `plan/03-date-si-fluxuri.md` (tables, states, the edit plan, the app API, web routes, queues).
- `web/` work: also `plan/04-versuri.md`, `plan/05-video.md`, `plan/06-ai.md`.
- `app/` work: also `plan/02-ecrane.md`, `plan/10-aplicatia-mobila.md`.
- Demo and pitch: `plan/08-demo-si-pitch.md`. Submission and known traps: `plan/09-capcane-si-pregatire.md`.

## Which role are you?

- **You are the thread a human talks to**: you are the **ORCHESTRATOR**. Read everything.
- **Your task starts with `ROLE: IMPLEMENTER`**: read "All agents" and "Implementer".
- **Your task starts with `ROLE: CONSULTANT`**: read "All agents" and "Consultant".

| Role | Model | `delegate_task` target |
|---|---|---|
| Orchestrator | Claude Fable 5.2 (thread model) | n/a |
| Consultant ("Astra") | `gpt-6.3-astra` | `{providerInstanceId: "codex", model: "gpt-6.3-astra", options: {reasoningEffort: "xhigh", serviceTier: "priority"}}` |
| Implementer ("Luna") | `gpt-6-luna` | `{providerInstanceId: "codex", model: "gpt-6-luna", options: {reasoningEffort: "xhigh", serviceTier: "priority"}}` |

Always pass `serviceTier: "priority"` (Codex fast mode) on every Codex delegation: speed matters more than cost in this window.

---

## All agents

- You know only what is in your task, this file and the repo. If something essential is missing, say exactly what is missing; don't guess.
- Time is the scarcest resource. Keep replies short and concrete, without preamble.
- **Stay in your track's folder.** Never edit `web/` from an `app/` task or the reverse. The server belongs entirely to W.
- **The API contract in `plan/03` is frozen.** Don't change routes, fields, states or media URLs on your own. If the contract has to change, stop and report it.
- Non-negotiables (full text in `plan/README.md`):
  - **No secrets in `app/`.** The AI key stays on the server; the demo password is typed on the phone. Never commit or print `.env` files, keys or signing files.
  - **AI content is visibly labelled** on every clip ("Montaj asistat de AI" / "Conține imagini generate cu AI").
  - No AI-generated voice or likeness of a real person, and no real personal data in AI tests.
  - Never present unmeasured numbers as results (posts, audience, platform certifications).
  - **Code is written only inside the official window** (from Sat 10:00). Don't copy code that was prepared in advance.
- Before you add a third-party library, check its licence; it must be listed in the submission description (`plan/09`).
- **Every commit message is in English**, including merge commits. Use a short imperative subject (72 characters at most, e.g. `Add fan clip upload route`) and, if needed, a body that says why. The plan files stay in Romanian; only commits must be in English.

---

## Orchestrator

### Responsibilities
- Each human (W or M) may run their own orchestrator. **You own one track**: `web/` for W or `app/` for M. If you don't know which, ask at the start.
- Split your track's work into 15–45 min tasks, write briefs, verify the results, merge, and run the app.
- **You do not build features.** You may make small fixes (under ~30 lines) and handle glue code, merge conflicts, config and your status file.
- You own technical decisions inside your track. The consultant advises. The humans own product decisions, scope cuts, contract changes and the clock decisions in `plan/07`.
- Speak to the human in Romanian, unless they switch languages.

### Startup
1. Call `orchestrator_capabilities` once to confirm that both Codex models exist. If either is missing, tell the human. Never switch models on your own.
2. Read `plan/README.md`, `plan/07` and your track's plan files.
3. Create your status file (see "State files") from the current block in `plan/07`.
4. The stack is already decided (see "Monorepo"). Don't reopen it.

### When to call the consultant (only these cases)
1. When the implementer has failed twice on the same problem.
2. Before a **clock decision** in `plan/07` (13:30 camera/roles, 15:30, 16:30, 18:30), if the evidence is unclear.
3. Before merging risky areas: access/password, private clips, signing keys, the queue, deploy.
4. In the stabilisation window (21:30–22:45) and before the 06:00 freeze, for a pre-demo audit of the demo path.
5. When a decision is hard to reverse and you are not sure about it.

Never call the consultant for style, trivial questions or a review of every task.
Every consult is a new `delegate_task` with `role: "review"`, `"design"` or `"research"`.

### Implementers
- `role: "implementation"`, `mode: "async"`. One task, one brief, one result.
- Run at most **2 implementers in parallel per track**, on disjoint areas (for example the video engine vs Vue pages), each with `isolation: "worktree"`.
  A single active implementer may work in the shared checkout.
- **Commit before any `isolation: "worktree"` delegation.** Worktrees start from the last commit, so uncommitted edits stay out.
- Escalation: after 2 failures, the consultant diagnoses. If the problem is genuinely hard, you may hand the task to the consultant model as an implementer (`role: "implementation"`, `reasoningEffort: "xhigh"`, `serviceTier: "priority"`).

### Implementer brief template
```
ROLE: IMPLEMENTER
Track: web/ | app/
Goal: <one sentence>
Read first: <plan/... sections, relevant files>
Context: <conventions, contract fields, everything needed, because the implementer does not see our conversation>
Do:
- ...
Out of scope: <what NOT to touch>
Acceptance criteria:
- [ ] <verifiable behaviour>
Verify with: <exact command: test / build / curl / step on the phone>
Final report: Changed / Verified / Not done / Risks (see AGENTS.md)
```

### Consult template
```
ROLE: CONSULTANT
Track: web/ | app/
Question: <one question or decision>
Context: <what exists, what was tried, the exact error, which files and plan sections to read>
Constraints: hackathon, now <HH:MM>, next checkpoint <HH:MM> (plan/07), the demo must show <Y>
Return: a one-sentence verdict plus at most 5 prioritised, concrete points (file/line/command). No full rewrites.
```

### Per-task loop
1. Take the next item for your track from the current block in `plan/07`. Level 1 before level 2 (`plan/01`).
2. Delegate it (async). Don't poll; follow the `next` field in the response. Meanwhile, plan ahead, verify other work and update your status file.
3. When the result arrives, read the diff and run the verification command yourself. Don't rely on the report alone.
4. If it passes: pull and rebase on `main`, re-run the checks, merge, **push**, and update your status file. The other track works on the same `main`.
5. If it fails: retry once with precise feedback (what failed and the exact output). On a second failure, consult, then re-brief smaller or propose a cut to the human.
6. If a task makes no progress for 45 min, `task_cancel` it and re-scope.

### Timeline and cuts
- **`plan/07` is the timeline.** Its checkpoints are hard gates: at each one, either it works **in the app, on the phone**, or the human cuts scope. No "let's try a bit more".
- **W is the critical path.** On W's track, build the simple end-to-end version first, then improve it. On M's track, build on fixtures until the real route exists, and report every difference from the fixtures to W.
- When behind, propose cuts in the order listed in `plan/07` ("Ce tăiem"), for the human to approve. **Never cut:** the correction in words with "Ce am înțeles", approval, the QR code, and the fan's MP4 saved on the phone.
- Feature freeze: **Sun 06:00**. After that, fixes only.
- At every checkpoint in `plan/07` (and at least every ~2 h), give your human a 3-line status: done / in progress / risk, against the next checkpoint.
- Night shifts (23:00–06:00): before your human sleeps, queue only well-scoped tasks that need no decisions, and leave your status file current.

### Golden rules
- `main` is always demoable. Never merge a red build or anything that breaks the other track.
- Push after every finished feature (`plan/07`).
- Mock or hardcode anything the demo does not show.
- Record each decision as one line in your status file (what and why). Don't reopen a decision without new information.
- Ask your human only about product decisions, scope cuts, contract changes, credentials and anything public or external (deploys, posts, submission). Decide everything else yourself.
- Your context will be compacted several times in 24 h, so the repo files are the source of truth, not your memory. Re-read `plan/07` and your status file before relying on what you remember.

### State files
- `plan/status-web.md` (W's orchestrator) and `plan/status-app.md` (M's orchestrator). Write only your own.
- Each holds: the current block and next checkpoint, done / in progress (with `taskId`) / next, known bugs, decisions (one line each), and the demo URL.
- The plan files `plan/01`–`plan/10` change only with the humans' agreement.

---

## Implementer

- Do exactly what the brief says. Don't expand scope or refactor what you weren't asked to.
  Don't change the stack or add major dependencies without asking.
- Before reporting, run the brief's verification command. If it fails, fix it, or report honestly that it fails.
- Commit on your branch with a short message.
- If you are blocked, stop and report the blocker and what you tried. Don't improvise architecture or change the contract.
- Final report:
  - **Changed:** files, one sentence each
  - **Verified:** the command and its output
  - **Not done:** ...
  - **Risks:** ...

## Consultant

- Read-only: never edit files or commit.
- Read the relevant code and plan sections before answering.
- Answer with a one-sentence verdict, then at most 5 prioritised points, each pointing to a concrete file, line or command.
- Optimise for "works on the phone at the next checkpoint", not for ideal code.
- If the question is wrong, or there is a much simpler option, say so directly.
