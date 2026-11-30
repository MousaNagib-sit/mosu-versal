# موسى نجيب موسى — Clean Rebuild

A from-scratch, dependency-free rebuild of the literary archive website of
**Dr. Mousa Nagib Mousa (موسى نجيب موسى)** — bilingual (Arabic RTL primary,
English toggle), preserving the design and core content of the previous site.

Authorized by the site owner on 2026-11-30: no existing data on GitHub,
Vercel, or the old database needed to be preserved; **preserving the design
was the priority**.

## Why a rebuild

The previous project (Google AI Studio / Grok App Builder export) was a
TanStack Start + Postgres application whose Vercel build ran database
migrations (`npm run build` → `db:migrate`), which made deployments fragile:
updates pushed from the studio reached GitHub but did not reliably reach the
live Vercel site. This rebuild removes that failure mode entirely — there is
**no build step, no database, and no server code**. Content lives in one
data file and the site is plain static files, so every Git push is exactly
what Vercel serves.

## Structure

| File | Purpose |
| --- | --- |
| `index.html` | Page shell: sidebar nav, top bar, hero, section containers, footer |
| `styles.css` | Design system (palette, pills, cards, RTL layout, responsive rules) |
| `data.js` | All archive content as `window.ARCHIVE` — bilingual `{ ar, en }` text |
| `app.js` | Rendering, language toggle, works category filter, index search, "Ask the archive" |
| `vercel.json` | Static deployment config (no build/install command) |

## Design preserved

- Palette: canvas `#f3eee6`, paper `#faf6f0`, ink `#2c2824`, muted `#6f675e`,
  line `#e3d9cc`, umber primary `#6e3b2e`, sage `#3f6a60`.
- Cairo font for Arabic; serif display for English headings.
- Rounded cards (~1.75rem), soft shadows, pill buttons (umber / sage / quiet).
- Right sidebar (RTL) with "أرشيف أدبي" badge, name, nav — البداية، السيرة،
  المؤلفات، مقالات، مؤتمرات، استشارات، اسال الأرشيف — and an editing-studio
  button (placeholder in v1). Top bar with site label, فهرس (index) search,
  and EN toggle.
- Hero with name, chips (١٧ يوليو ١٩٧١ · مطاي · المنيا · اتحاد الكتاب العرب),
  the original intro text, CTA pills, and the three original stats.

## Content preserved

Extracted as **text only** from the old project's `src/data/archive.ts`
(read-only; no code or image files were copied):

- 35 works across 6 categories (stories, narrative, children, theatre,
  studies, research) with year, publisher, and blurb in Arabic and English.
- 12 articles/pointers with excerpts, archive essays, and original links.
- 6 gatherings & prize entries, 4 consultation services (with first-session
  fees), 10 awards, 5 education entries, 7 roles/memberships, social links,
  biography, and the archive fact sheet.
- "Ask the archive" is a client-side search over this documented content
  only — faithful to the original rule: it does not invent quotations, and
  says so when something is not in the archive.

## Placeholders / what is NOT in v1

- **Images are placeholders.** The portrait area is a CSS panel with the
  original badges ("قاص وروائي", "دكتوراه بامتياز مع مرتبة الشرف الأولى،
  ٢٠١١") and book covers are styled CSS spines. The original portrait and
  cover image files must be added deliberately (e.g. into `assets/`) — they
  were intentionally not bulk-copied from the old repository.
- The editing studio (استوديو التحرير) is a non-functional placeholder;
  content edits are made by editing `data.js` for now.
- Consultation booking is informational (services + fees), as in the
  original's public pages.

## Run locally

```bash
cd mosu-rebuild
python3 -m http.server 8000
# open http://localhost:8000
```

## Next steps (need the owner's approvals, planned for the morning session)

1. Review the rebuild with Dr. Ahmed; adjust design/content.
2. Add the original portrait/cover images into `assets/` and wire them in.
3. Push to GitHub (`MousaNagib-sit/mosu-versal` — replace contents, or a new
   repository) via the connected GitHub connector, with his approval.
4. Link the GitHub repo to Vercel (Git integration, production branch
   `main`) in his Vercel account, verify an automatic deployment succeeds,
   and confirm a test commit goes live — closing the original
   "updates reach GitHub but not Vercel" problem.
5. Optional later: a real shared database / studio only if live content
   editing is wanted; it is not needed for publishing updates.
