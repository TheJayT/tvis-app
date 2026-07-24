# TVIS App

Browse [TV Is My Pacifier](https://tvismypacifier.com)'s daily "This Week on TV" schedule,
one day at a time, in a clean and fast interface — built to run as a
Home Assistant add-on (Ingress-enabled, shows up as a sidebar panel), or standalone.

This is an unofficial, unaffiliated client. It reads the public WordPress API that
tvismypacifier.com already exposes and reformats it; it isn't associated with or
endorsed by the site.

## Features

- Day-by-day schedule with Prev/Next navigation
- **Today** button and a date picker to jump to any date
- Show names link out to a description: a direct [TVmaze](https://www.tvmaze.com)
  page when available, otherwise an IMDb search
- Responsive layout with light/dark mode
- Server-side caching (30 min for schedule pages, 7 days for show-description lookups)
  so it's gentle on both the source site and TVmaze's API

## Installing as a Home Assistant add-on

1. In Home Assistant: **Settings → Add-ons → Add-on Store**
2. Click the **⋮** menu (top right) → **Repositories**
3. Add this repository URL:
   ```
   https://github.com/TheJayT/tvis-app
   ```
4. The **TVIS App** add-on will appear in the store — install and start it
5. Optionally enable **Show in sidebar** in the add-on's page for a one-click panel

## Running standalone

Requires Node.js.

```bash
npm install
npm start
```

Then open http://localhost:3000 (default port; override with the `PORT` env var).

## How it works

The server scrapes tvismypacifier.com's WordPress REST API for its "This Week on TV"
posts, extracts the per-day schedule from each week's post content, and serves it as
JSON to a small vanilla-JS frontend. No database, no external accounts required.

## License

[MIT](LICENSE)
