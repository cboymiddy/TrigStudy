# Trig Blast 💥

An arcade-style mobile trainer for a 5-minute trig speed test. It's a static site: no build step, no server code, and it works offline once it has loaded.

## Modes
- **Blast**: trig blocks stack up from the bottom. Answer the glowing block to blast it before the stack reaches the dashed line. You get combos, a combo multiplier, Fever mode (double points), Freeze and Bomb power-ups, and the drop speed rises with each level. A missed problem comes back a few blocks later.
- **Speed Test**: a 5:00 run that copies the real sheet. The mix is 20 sin, 20 cos, 15 tan and 25 conversions, using both degree and radian inputs. You race a 👻 ghost of your best run, and an 80-dot "sheet" fills in as you go. Afterwards you get a breakdown by category, your slowest answers and a review of every miss.
- **Focus Drills**: pick Tangent, Conversions, Quadrants III & IV, My weak spots or Everything. A miss opens a full explanation with a unit circle, and missed questions come back until you get them right.
- **Unit Circle**: tap any angle to see degrees, radians, sin, cos and tan. Also has a "quiz me" mode, tip cards (ASTC, reference angles, the tangent ladder, the denominator decoder for conversions) and a full reference table.
- **Progress**: level and XP, a mastery map (function × angle), Speed Test history, badges, and themes you unlock by levelling up.

Problem picks in Blast and the drills lean toward **tangent**, **non-obvious conversions** (120°, 135°, 150°, 210°–330°) and **Quadrants III/IV**. They also adapt to the items she gets wrong or answers slowly. Progress is saved in the browser's localStorage on each device.

## Answer input
- **Exact values**: tap the magnitude. For a negative answer, tap **−** first. That split makes her decide the sign (ASTC) and the reference value as two separate steps.
- **Degrees → radians**: tap a numerator (π, 2π, … 11π), then a denominator (/2, /3, /4, /6). Use ✓ for whole answers like π or 2π.
- **Radians → degrees**: type the number. Three-digit answers submit automatically.

## Publish on GitHub Pages
1. Create a new public repository on GitHub, for example `trig-blast`.
2. Upload everything in this folder: `index.html`, `css/`, `js/`, `icons/`, `manifest.webmanifest`, `sw.js` and `.nojekyll`. You can drag the files into the GitHub web uploader or use git:
   ```bash
   git init && git add . && git commit -m "Trig Blast" && git branch -M main
   git remote add origin https://github.com/<you>/trig-blast.git && git push -u origin main
   ```
3. On GitHub, open **Settings → Pages → Build and deployment**, choose **Deploy from a branch**, then pick `main` and `/ (root)`.
4. After about a minute the site is live at `https://<you>.github.io/trig-blast/`.

**On her phone:** open the link, then use **Share → Add to Home Screen** on iPhone or **⋮ → Install app** on Android. It then runs full-screen like an app and keeps working offline.

All paths are relative, so the site works from any repository name or subfolder.

### Updating later
The service worker loads the app from cache first and fetches updates in the background, so after you push a change she will see it on her **second** launch. To force an immediate refresh for everyone, change `CACHE = 'trigblast-v1'` in `sw.js` to `v2`, `v3` and so on.

## Run locally
```bash
python3 -m http.server 8765
```
Then open http://localhost:8765. Add `?debug` to the URL to stop the game from auto-pausing when the tab is hidden.
