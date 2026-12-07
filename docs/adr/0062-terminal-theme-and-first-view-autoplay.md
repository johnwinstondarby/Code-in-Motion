# ADR 0062: Terminal theme and first-view autoplay for public presentation

- Status: Accepted (Pilgrim, 7 December 2026); implemented in plugin 1.0.2
- Supersedes: the "no CLI/syntax category colouring" rule of the October 2026 colour grammar, for the bundled Git lessons' public default only

## Context

Code in Motion now also presents Localis to visitors, not only to learners. Most visitors stay a few seconds. The single-blue teaching console reads as one block of text at a glance, and the Player waits for a press of Play.

## Decision

1. A fourth learner theme, **Terminal** (id `starship`), shows a Starship-style prompt (`~/localis/handbook on main ❯`) and git's own default output colours: status sections, diffs and hunks, diffstat bars, log and reflog decorations, branch lists, and error, warning and hint prefixes.
2. The bundled Git lessons open in Terminal. It holds on light-mode devices; a contrast preference and an explicit learner choice still win.
3. The Player presses its own Play control once when it first comes into view. Reduced motion, any learner interaction, or `autoplay="off"` on the shortcode prevents it.
4. Localis, High Contrast and Light keep the blue colour grammar unchanged, and every teaching feature (limn, focus band, risk badges, Explanation pane) stays in every theme.

## How

- Colouring is Player-side, derived from rendered text (`console-colour-binding.mjs`, `console-git-colours.mjs`), like the wrap binding. The console renderer, its protected oracle and engine 1.0.1 are unchanged; line text is never altered.
- Fourteen colour roles (`term-*`, `git-*`) are defined in every theme; the blue themes set them to console text.
- Git's red is a softer coral (`#FF9580`) so it stays distinct from the CANNOT BE UNDONE badge red.

## Deferred

Formal renderer-level role specification, author control of roles in lesson JSON, and the multi-pane line on main are left until after emplacement.
