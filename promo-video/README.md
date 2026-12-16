# FitLens promo video

Commercial / promo video for FitLens, built with [Remotion](https://www.remotion.dev/) (React → MP4).
The creative brief is in `FitLens_Premium_Advertisement_Storyboard.pdf`.

## Run

```bash
npm install
npm run studio            # preview in the browser
npm run render:three-v2   # render the latest cut to out/
```

Compositions live in `src/` (`Root.tsx` registers them). Voice-over clips in `public/vo*/`
come from the `generate_vo*.py` scripts; app screen recordings are in `public/clips/`
(captured with `record_clips.ps1`).

## Assets not in git

The repo is public, so these licensed files are gitignored. Put them in place before rendering:

- `public/fonts/` – SF Pro Display / Text / Rounded `.otf` files (download from Apple's developer fonts page; their license does not allow redistribution).
- `public/bgm*.mp3` – background music tracks (`bgm.mp3`, `bgm-energy.mp3`, `bgm-fitness.mp3`, `bgm-inspired.mp3`, `bgm-upbeat.mp3`). Ask the video owner for the files.

Rendered output goes to `out/` (also gitignored).
