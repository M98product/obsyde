# Obsyd — GPU compute for AI agents

Static site (no build). Deploy the folder as is on Vercel (push to GitHub, import the repo).

- `index.html` — landing: hero, routing / x402 / receipts, sandbox, pricing, developers, $OBSYD token, footer
- `gpus.html` — GPU prices across 46 clouds + offers by cloud
- `assets/obsyd.css` — styles (Instrument Serif · Onest · IBM Plex Mono, night teal + beige + Elysium turquoise, dark/light)
- `assets/obsyd.js` — animations, sandbox, tables
- `assets/data.js` — **settings to fill in**

## Settings (assets/data.js)
- `api`: your backend URL. When set, the GPU page reads `/api/v1/gpus` and `/api/v1/gpu/offers`
  and switches from "Sample data" to "Live feed". Until then it shows the indicative sample.
- `app`, `docs`, `x`: links for the buttons
- `ca`: $OBSYD contract address (the Copy buttons use it)
- `trade`: Montra link
- `margin`: 0.10 = cloud price + 10%

The sandbox is a browser simulation: it sends no payment and rents nothing.
