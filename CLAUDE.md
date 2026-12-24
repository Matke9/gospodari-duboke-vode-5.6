# CLAUDE.md

## Board restyle

These rules apply to every prompt in the multi-prompt restyle of the Floodmark game screen.

### Target look

The screen should read as a digital fantasy board game, not a web app. An illustrated, aged-ink city map fills the whole window. Locations are carved plaques sitting on the map. The interface is a thin ornamental frame at the screen edges. Today it is a flat cream rectangle on pale blue, surrounded by white panels.

### Rules

1. Presentation only. Do not change game rules, turn logic, state shape, network messages or saved data.
4. Nothing that is visible or clickable today may disappear. It may move into a drawer, tooltip or popover.
5. Keep the penalty marker track and the round track permanently visible, on the board or directly beside it. Never put them in a tab, drawer or menu.
6. Do not add a discard pile element.
7. Do not spend effort on individual commission cards or individual built sites. They only inherit the shared frame style.
8. Use the existing framework and styling approach. Do not add a UI library.
9. Put colours, fonts, sizes and board coordinates in shared tokens or one layout file, not inline in components.
10. After each prompt, run the project's existing checks, take a screenshot at 1920x1080 and at 1857x921, look at both, and fix visible faults before reporting.
