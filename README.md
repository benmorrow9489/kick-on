# Kick On

An original Aussie Rules career game for the phone. Create a player at 14, train week by week, climb from local reserves to the national draft, then coach after retirement.

Kick On is a personal, offline-first web app. Progress is saved on the device in multiple slots. No account is required.

## Play

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
npm run preview
```

On iPhone, open the site in Safari, tap Share, then Add to Home Screen.

## GitHub Pages

The production build is served from `/kick-on/`:

```bash
BASE_PATH=/kick-on/ npm run build
```

Pushes to `main` deploy through `.github/workflows/pages.yml`.
