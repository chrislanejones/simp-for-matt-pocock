# Working Notes

## Learner context

| Item | What is established |
|---|---|
| Requested topic | Origination, SSOT, level and folder placement, variants, large to small, relation to Figma |
| Grounding app | A private Next.js media app, as of 12-01-2026. Never name it on the site |
| Teaching preference | Tables over prose, short rows, bold the key number (dyslexia) |
| Listening | Wants an audio version of every lesson, played from the landing page |
| Prior knowledge | Not assessed. Ships React/Next.js apps with shadcn/ui; Felix (agent) does SSOT drift work |
| Evidence of understanding | None yet; reading the lessons does not count |

## Teaching decisions

- Three lessons cover the six requested topics: 1) origination plus large to small, 2) SSOT plus folders, 3) variants plus the Figma property map. Figma is woven through all three instead of being its own lesson.
- No GLOSSARY.md yet. The skill says terms go in only once Chris can use them. Candidates: main component, instance, token, primitive, variant, component set, split truth.
- Numbers in lesson 2 come from `grep` on the example app: 149 raw `<button>` in 63 files, `ui/button` imported by 2 files (both in `ui/`), 16 brand-color buttons with 12 distinct class strings, 7 single-user shared components, `media-row.tsx` unused, `--primary` and the brand token both `#e8a33d`. Token and file names on the site are renamed to generic ones (`--color-brand`, `api-key-form.tsx`).
- "Which side is the source of truth, Figma or code?" is labeled as my recommendation, not a sourced rule.
- The figure of 11 atoms from 4 components in the layers demo is counted from the demo markup itself.

## Next-session prompts

| Prompt | Why it matters |
|---|---|
| Which button in the app should move onto `ui/button` first? | Turns the split-truth finding into a real change |
| Should `--primary` point at `--color-brand`, or the other way? | Probes token naming (semantic vs brand) |
| Draw the boxes on Image Horse's editor screen | Transfer of lesson 1 to a second app |
| When do `compoundVariants` earn their place? | Next step after lesson 3 |
