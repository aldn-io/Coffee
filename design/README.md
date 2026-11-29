# Design reference

`canvas/` holds the source of the 7 mockup screens (390 × 844), copied from the design canvas:
https://claude.ai/artifact/KWmgfyEikYcsTnREKogNmb

| File | Screen |
| --- | --- |
| `Main.dc.html` | Le cadran (home) |
| `Detail.dc.html` | La partition |
| `Ajouter.dc.html` | L'étiquette |
| `Profil.dc.html` | Le comptoir |
| `Minuteur.dc.html` | Jouer la partition |
| `Ecrire.dc.html` | Écrire ma partition |
| `Equipement.dc.html` | Le cartel |

These are a **reference, not production code**. They use the canvas runtime (`support.js`,
`{{…}}` templates, `<sc-for>`), so they do not render on their own: open the canvas link to see them.

Exact values (sizes, offsets, colours, SVG paths) are read from these files when building each
screen. PNG exports for screenshot comparison are added in P1 under `design/screens/`.
