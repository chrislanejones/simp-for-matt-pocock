# UI Components Resources

Sources checked on **12-01-2026**.

## Knowledge

- [React: Thinking in React](https://react.dev/learn/thinking-in-react)
  Draw boxes, name them, nest them into a hierarchy; single responsibility; top-down vs bottom-up. Primary source for lesson 1.

- [Brad Frost: Atomic Design, chapter 2](https://atomicdesign.bradfrost.com/chapter-2/)
  Atoms, molecules, organisms, templates, pages. "Not a linear process, but rather a mental model."

- [Kent C. Dodds: AHA Programming](https://kentcdodds.com/blog/aha-programming)
  "Prefer duplication over the wrong abstraction." When a component should wait to be born.

- [Figma: Guide to components](https://help.figma.com/hc/en-us/articles/360038662654-Guide-to-components-in-Figma)
  Main component and instance definitions.

- [Figma: Create and use variants](https://help.figma.com/hc/en-us/articles/360056440594-Create-and-use-variants)
  Component sets, variant properties and values, naming with slashes.

- [Figma: Explore component properties](https://help.figma.com/hc/en-us/articles/5579474826519-Explore-component-properties)
  The five property types: variant, boolean, text, instance swap, slot. Primary source for lesson 3.

- [Figma: Guide to variables](https://help.figma.com/hc/en-us/articles/15339657135383-Guide-to-variables-in-Figma)
  Figma's equivalent of tokens and CSS custom properties.

- [Figma: Code Connect](https://developers.figma.com/docs/code-connect/)
  Links code components to Figma components in Dev Mode. Paid seats only.

- [Design Tokens Community Group: Format module](https://www.designtokens.org/tr/drafts/format/)
  The cross-tool token file format. Latest published version 2025.10; the draft is dated 09-08-2026.

- [Bulletproof React: Project structure](https://github.com/alan2207/bulletproof-react/blob/master/docs/project-structure.md)
  Shared components vs feature folders, no cross-feature imports, one-way imports. Primary source for lesson 2.

- [Next.js: Project structure](https://nextjs.org/docs/app/getting-started/project-structure)
  Safe colocation in route folders, private `_folders`, `(route groups)`, three placement strategies.

- [shadcn/ui: Introduction](https://ui.shadcn.com/docs)
  "Not a component library. It is how you build your component library." Why primitives live in your own `components/ui`.

- [cva: Class Variance Authority](https://cva.style/docs)
  Variant-driven class names with generated types. What the example app's Button uses.

## Wisdom (Communities)

Community preferences are unstated, and no communities have been researched yet.
Look for one on the design side (Figma) and one on the code side (design systems
and tokens) when Chris wants real-world feedback.

## Gaps

- No high-trust source yet on "Figma or code: which owns the truth?" The lesson labels its answer as a recommendation.
