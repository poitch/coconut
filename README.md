# Coconut's landing page

The page at <https://poitch.github.io/coconut/>, served by GitHub Pages from `main`. It's plain HTML, CSS and a small script, with no build step. The app itself lives in a separate private repo.

## Preview

```sh
python3 -m http.server 8765
```

Then open <http://localhost:8765/>.

## How it works

- The page is laid out like a Coconut board. Scrolling through the first screen zooms into its 2027 tile, then on through Travel, Japan and Kyoto (`zoom.js`).
- The zoom is drawn from ten real screenshots of the app (`img/zoom/`), each taken after zooming the one before by a known ratio about a known point. The script scales one frame toward the next and fades the sharper one in, so the zoom matches what the app's camera would show.
- Light and dark versions of every picture follow the visitor's system setting.
- Visitors who prefer reduced motion get the first screen without the zoom.

## Remaking the pictures

The screenshots come from the app's visual harness (`tools/visual/shoot.mjs` in the app repo), which runs the real web UI in WebKit against the seeded demo workspace. Before capturing, the harness removes the seed's synthetic test clip.

- **Zoom frames:** a script enters 2027, hides the toolbar, then calls `app.zoomBy` three times per board, toward Travel, Japan, November and Kyoto. If the seed's layout changes, the ratios and points in `zoom.js`'s `STEPS` and the edge colours in `EDGES` need updating to match.
- **Feature shots:** these come from the harness's own check scripts (`search`, `format`, `pdf`, `panel`, `modes`, `edges`, `claude`), in both themes.

Frames are encoded with `cwebp -q 80` at 1440 and 2880 px wide.

## Releases

The app's downloads are attached to this repository's releases, because the app's own repository is private. Each release has one file, `Coconut.dmg`, and the page's buttons link to `releases/latest/download/Coconut.dmg`, so a new release needs no change here.

To publish a version, in the app's repository:

1. Raise `version` in `apps/desktop/src-tauri/tauri.conf.json`, commit, and run `scripts/release.sh`. It signs, notarizes and staples the app and its DMG, in `target/release/dist/Coconut.dmg`.
2. Tag the commit there (`git tag v0.2.0 && git push origin v0.2.0`).
3. Publish it here: `gh release create v0.2.0 target/release/dist/Coconut.dmg --repo poitch/coconut --title "Coconut 0.2.0" --notes-file <notes>`.

## Fonts

Safari on a Mac uses the system's New York, as the app does. Other browsers use Newsreader (SIL Open Font License, `fonts/OFL.txt`).
