# SWKIMMS.github.io

Portfolio of Minseok Kim, a Computer Science undergraduate who works with robots
(Physical AI, haptics, human–robot interaction). Astro + three.js, deployed to GitHub Pages
at `https://swkimms.github.io`.

The first screen is a live universe made of cubes: it assembles into a spiral galaxy, re-forms
into a lattice, a pin field and a binary system as you scroll, bends its spacetime grid under the
pointer and goes supernova on a click. Same palette and type as the GitHub profile.

## Run it

```bash
npm install
npm run dev      # local dev server
npm run build    # static site in ./dist
npm run preview  # serve ./dist
```

## Update the content

Everything the page says is in `src/data/portfolio.ts`: the profile, the hero chapters, projects,
and the logbook. Add a logbook entry with a `kind` of `Built`, `Tried`, `Talk` or
`Read`; the filter buttons follow automatically. Project screenshots go in `public/work/`.

## Images

Project images are screenshots of the owner's own work. Everything else is drawn live in three.js.
