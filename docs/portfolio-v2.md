# Portfolio v2 — organisation and editing

Develop and publish changes on `v2`. Do not update `main` without the owner's explicit approval. Keep private plaintext and passwords outside the repository and the web-server root. Access management uses Netlify Functions and Blobs; see [private-access.md](private-access.md). Do not introduce a paid service without approval.

## Files

- `index.html`: shared shell, homepage, project views and contact form markup.
- `css/portfolio-v2.css`: the active v2 stylesheet. The other stylesheets support legacy pages.
- `js/portfolio-v2.js`: navigation, shared case-study components, filters, image preview and homepage interactions.
- `content/projects.js`: the 3 editable public cases, cards, image references and image metadata. Card titles and tags come from the matching case, so edit them in one place.
- Only Buchfix, Loyalty and Moovit (`niewidomi`) are public in v2. TAURON and the other seven existing cases are served through authenticated Functions from Netlify Blobs; see `server/archive.mjs` and `docs/private-access.md`. Earlier public copies in Git, old deploys and the unchanged `main` are not erased by this change.
- `content/media/`: extracted public images whose bytes differ from the original asset files. Other image references reuse matching files already present in the repository. Keep image contents unchanged when relocating them.
- `tools/prepare-private.py`: prepares an external private upload bundle. The previous browser-encryption publication command is retired; see `docs/private-access.md`.

Run `npm ci` and `npm run build`; Netlify publishes only `dist/`. For public-only local preview use `python3 -m http.server 8000 --bind 127.0.0.1 --directory dist`. The Python server does not implement Functions or Netlify Forms. See [private-access.md](private-access.md) for private-access tests and activation.

## Shared components and data

Two layouts remain intentional: `long` for narrative case studies, and `showcase` for shorter image-led projects. Showcase uses a viewport-wide layout with the original synchronized media/text columns: the shorter column stops at its top or bottom while the longer continues. Below 900px it retains its original stacked layout. Do not add unverified research, outcomes or client details to make their narratives match.

Use case `tags` from this vocabulary: Product design, UI design, Design strategy, Design systems, Web, Mobile app, Email, Accessibility. Filters use exact tags, and cards display all tags used for filtering. The case header uses the same tags.

Metadata describes what is known: Role; Client or Industry; Platforms where available; a Product website, Company website or Organisation website link where appropriate. Do not invent a client or a live product URL. Use `iOS, Android, Web` for platform lists.

`blocks` and `description` contain text, lists, headings, illustrations and occasional rich HTML. Section headings render as h2; subsections as h3. Sequential lists use the shared numbered-card style. Research statistics and process diagrams retain distinct components. Text supports trusted HTML only. Use `<strong>` for emphasis.

Illustrations use one renderer for both layouts. Provide `alt`, `caption`, `width`, and `height` on image blocks or in the shared `media` map. Captions describe what a screen shows; they must not imply a research result. Hero images and illustrations open through the same accessible preview. Tab enters image controls; Enter/Space opens the preview; Escape closes it and returns focus. The preview traps Tab between its controls.

Current layout: hero, title, introduction and metadata use the main case width; narrative content uses a centred column up to 720px, with text left aligned. More projects uses the original wider layout. Mobile-screen pairs are intentional. Test at 375, 768 and 1440px when changing the shared layout.

## Verification

```bash
python3 -B -m unittest discover -s tools -p 'test_*.py'
node --check js/portfolio-v2.js
node --check content/projects.js
```

With Playwright and Chromium installed, start the local server, then run:

```bash
node tools/test-portfolio-browser.cjs
```

Override `PORTFOLIO_TEST_URL` for a different local port. The checks cover the 3 public cases, homepage section navigation, protected full list, titles/tags, metadata, captions/alt text, image decoding, keyboard access, focus trapping/return, overflow and page-title restoration. They never submit contact forms. Confirm remote publication separately after pushing `v2`.

The menu Projects link scrolls the homepage to `#projects`. `#all-projects` and the earlier `#more-projects` link share one password-protected view. Anonymous deep links to former public cases lead to this view as well; their source and images are absent from `dist/`. The publication uses an explicit file allowlist, including only images referenced by the three public cases; legacy HTML is excluded.

Homepage section links align the section heading below the measured sticky menu with 24px extra space, including navigation back from case views.

Hero images retain their intrinsic size limit. Standalone illustrations fill the centred reading column (up to 720px) at their original aspect ratio. Image groups keep their internal layout. Interactive artwork follows the standard images in the lightbox. Card thumbnails keep their existing crop. Showcase columns use the full available page width with smaller side gutters, while prose stays within 800px. The existing image preview remains keyboard accessible.

Menu links update browser history without native fragment scrolling. Anchor alignment is checked again after the menu/reveal transition and font loading; manual input cancels pending alignment. The owner table merges password usage and its date into First use, and blocks pointer/keyboard actions with an accessible loading overlay until an operation succeeds or fails.

Private text-first cases may use `cover: "typographic"` and optional `coverLabel` on their card, without an image. Long cases support optional `chapters` (`id`, `label`) targeting matching heading block IDs. Chapter controls scroll within the case without changing the route. These features are generic; private narratives must remain outside Git. Owner uploads use additive, conditional imports, preserving unrelated private entries.

Private repository synchronization uses `server/sync.mjs` (GitHub Actions OIDC), generic templates in `tools/private-repo/`, and owner-authenticated ZIP export in `owner/repository.js`. Only `adamusdaniel/portfolio-private` with visibility Private and branch v2 may publish. No long-lived publishing secret is required. Templates copied to the owner static directory contain no project data. Private content stays in its separate private repository and Netlify Blobs. See the private-access guide for activation and editing.

Private executable prototypes use the structured `prototype` block, protected gzip HTML artifacts, and a sandboxed iframe. Generic support is in `server/prototypes.mjs`; actual application source and compiled assets must remain outside this public repository. See the private-access guide for limits, build and verification.

Private prototypes load automatically inline when the authenticated case opens, without moving focus or opening a modal. Restart and fullscreen controls remain available. Leaving the case or losing access clears the embedded document.

Use optional plain-text `metadataSummary` values keyed by tile label for concise summaries. Keep the full values in `details`.

Use the optional prototype `note` for limitations below the player. Prototype descriptions support escaped `**bold**` emphasis. The isolated player cancels anchor navigation and form submissions so fragment links cannot load the portfolio inside the prototype. Application-specific device frames and retained search state belong in the private prototype source.


Mobile behavior: root horizontal overscroll is constrained while deliberate local scrollers (project strips, filters and the owner table) remain usable. Contact grids shrink correctly at tablet/landscape widths. Text inputs use at least 16px on mobile to avoid iOS focus zoom; user pinch zoom is retained.

The prototype player is a live, non-modal inline dialog. Fullscreen promotes that same element to a viewport modal with `showModal()`, without moving/reloading its iframe or depending on the element Fullscreen API (unavailable on iPhone Safari). Close/Escape restore page scroll and focus; losing access or leaving the case removes the modal and scroll lock. The visual viewport adjusts the available height for browser chrome, rotation and the software keyboard. Browser chrome may remain visible on iPhone.

Run `npm run test:mobile` after `npm run build`. To include the actual private catalog, set `PORTFOLIO_PRIVATE_ROOT` to its separate checkout; the test imports sources into a transient local HTTPS store and never copies private data into Git or dist. It audits 11 viewport sizes, all home sections, cases, password view, owner panel, clipping, horizontal page pan, local scrolling, images, input sizing and prototype rotation with the Fullscreen API disabled. Remote Lovable is mocked. `PORTFOLIO_BROWSER=webkit` selects WebKit when that browser is installed; Chromium mobile emulation does not establish a real iPhone Safari test.
