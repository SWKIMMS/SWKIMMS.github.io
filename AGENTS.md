# AGENTS.md

Instructions for any AI coding assistant working on `SWKIMMS.github.io`, the English portfolio of
Minseok Kim (GitHub `SWKIMMS`), deployed to GitHub Pages by `.github/workflows/deploy.yml`.

## What the page is

Same visual language as the owner's GitHub profile (owner's request): night ground `#0b0e12`,
hairline plates (`#232a32`) with mono label strips, Barlow Condensed for display, JetBrains Mono for
text, mint `#7df9b8` as the main accent, amber `#ffb86b` and sky `#6cb6ff` as supporting ones.

1. **Hero** (`.hero`, pinned for 4 screens): "MINSEOK KIM." fitted to the full width (mint period),
   assembled from slices on load, over a live three.js universe (`src/scripts/cosmos.ts`):
   thousands of cubes on springs, a spacetime grid that bends under mass, a rotating tesseract and
   a star field. Each chapter re-forms the cubes: Spiral galaxy → Lattice (Physical AI) →
   Pin field (Haptics) → Binary system (HRI). It moves on its own (rotation, lattice shuffles,
   rain on the pin field, a pulsar) and answers input: pointer = black hole that bends the grid,
   click = supernova (shock ring), pointer over the pin field = ripples.
2. **About** plate: "I build things people can feel.", statement, the stack as keycaps (typing
   animation, stepped so a key is never half lit), facts.
3. **Projects** plate: big names as the index, a sticky 4:5 preview of the real screenshot.
4. **Logbook** plate (replaces Publications): kind colours Built = mint, Talk = amber, Read = sky.
5. **Contact** plate rows, then the footer: "END OF FILE." and the name assembled again.

## Files

- `src/data/portfolio.ts`: all words, chapters (formation names), projects, logbook. Entries with
  `sample: true` were drafted from public or remembered facts and need the owner's confirmation.
  Never invent credentials, papers or jobs.
- `src/pages/index.astro`, `src/styles/global.css`, `src/scripts/page.ts` (fitting, assembly,
  chapters, entrances, index, filter, clocks; lazy-loads `cosmos.ts`).
- `src/scripts/cosmos.ts`: `target()` defines each formation. A chapter change blends every cube
  from its old (live) formation to the new one with one ease-in-out curve over 1.6 s, swept from the
  centre outwards over ~0.65 s, with a small arc; a move interrupted mid-way restarts from where the
  cube is (`capture`). Pointer and supernova only push a separate spring offset (`O`, `V`), so they
  never disturb a transition. The camera tweens on the same curve (`camTween`); grid wells, lights
  and ground follow smoothed chapter weights (`wch`). `page.ts` commits a chapter only after the
  scroll rests in it for 180 ms, and captions hand over old-out-then-new-in. Phones get 2,400 cubes,
  desktops 6,000.
- `public/images/cosmos-poster.jpg`: fallback when WebGL is missing. `public/work/`: screenshots.

## Checks

The design-taste-frontend inspector is run with the profile's own conventions allowed:

```bash
npm run build
npx astro preview --host 127.0.0.1 --port 4321
node ~/.claude/skills/design-taste-frontend/scripts/lint.mjs src/
node ~/.claude/skills/design-taste-frontend/scripts/inspect.mjs http://127.0.0.1:4321/ \
  --allow eyebrow,mono,micro-label,shadow,text-shadow,hairline,outlined-box,icon-cards
```

Keep 60 fps: no allocations inside the frame loop, per-frame factors outside per-cube loops.
All motion stops under `prefers-reduced-motion` (the universe is drawn once per chapter).
