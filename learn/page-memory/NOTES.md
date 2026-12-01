# Working Notes

## Learner context

| Item | What is established |
|---|---|
| Requested topic | How one app's pages remember what they showed |
| Source | One change to a private Next.js media app (11-25-2026). The app is never named on the site |
| Teaching preference | Tables over prose, short rows, bold the key number (dyslexia) |
| Prior knowledge | Not assessed. Chris shipped the feature, so he knows the outcome, maybe not every reason |
| Evidence of understanding | None yet; reading the lesson does not count |

## Teaching decisions

- Lesson 1 teaches the mechanism through the example app's real code, not toy code.
- The live demo re-implements the helper in vanilla JS so the learner can break the restore gate and see the bug.
- The `setTimeout(0)` is explained as a deferral past React's `set-state-in-effect` lint rule (`eslint-plugin-react-hooks` 7.1.1 in the app), with its one-frame cost.

- Lesson 2 (12-01-2026) answers Chris's question "is this part of page memory, how does the audio player stay on each page": two layers, only the restore layer is page memory. Code is this site's own `assets/player.js`, so it can be linked and read.

## Next-session prompts

| Prompt | Why it matters |
|---|---|
| Which page in the app should remember next? | Turns the recipe into a real change |
| Would `useSyncExternalStore` remove the `setTimeout`? | Checks the read-after-mount reasoning |
| What should happen when a saved list hits 5 MiB? | Probes the quiet-failure trade-off |
