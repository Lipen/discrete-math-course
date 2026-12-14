# Prototype: Karnaugh-map formats

Question: how should a lab in the Svelte widget/component direction organize a topic — as a workbench, tabs, live theory, or a step sandbox?

- Object: Karnaugh map and exact minimum DNF, 3–6 variables, presets and custom cells.
- Five variables are two 4-variable layers (`x5`), six are four layers (`x5x6`); layer switch is part of the map.
- The sample list is a modal picker with DNF/CNF, minterms, X-sets and term/prime stats; it replaces the select.
- Restored from the old minimization lab: 2 variables, DNF/CNF switch, truth table, all minimum solutions, numbered formula terms, numbered prime swatches, region frames with wrap-around and term badges, all-zero/all-one/reset.
- Variants: `workbench`, `tabs`, `live-theory`, `step-sandbox`, switchable from the floating bottom bar or `?variant=`.
- The state is shared across variants; no persistence.
- This is throwaway. After the format verdict, promote the winning structure and delete the prototype.

Winner: `workbench` (the user prefers the first format: everything is visible on one surface). The other three are kept only as comparison drafts.
