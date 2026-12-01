# Mission: UI Components

## Why

Build app UIs (Image Horse, the media app, and the next one) from components that
have one source of truth. Know where each one is born, which folder it lives
in, how its variants work, and how it lines up with the same component in
Figma, so a design change is one edit instead of a search-and-replace.

This is the working interpretation of Chris's request on 12-01-2026: "UI
Components: origination, SSOT of UI components, level and dir placement,
variants, large to small pieces, relations to how Figma and other design
tools do design." Confirm or revise it next session.

## Success looks like

- Draw the boxes on any screen from large to small, and name the tree.
- Say when a piece should become a component, and when it should wait (one-job test vs AHA).
- Put a new component in the right folder on the first try (`components/ui`, `components`, or the route).
- Spot a split source of truth with the one-file test, in an existing app or a new one.
- Turn a Figma component set into a cva variant API, prop for prop, with state mapped to CSS.

## Constraints

- Three short lessons, about **15 minutes** each, with quizzes and an interactive layers demo.
- Each lesson also has an MP3 narration (Emma, via `~/repo/smart-voice`).
- Tables for comparisons; short prose for causal reasoning (see [NOTES.md](./NOTES.md)).
- The example app is private: quote its code, never name or link it.

## Out of scope

- Building a Figma library or setting up Code Connect (needs a paid seat).
- Storybook, visual regression testing, publishing a component package.
- Refactoring the example app's 149 buttons from this teaching repo.
