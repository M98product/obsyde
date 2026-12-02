# Obsyd — GPU compute for AI agents

Static site + serverless API in `api/` (Vercel). Push to GitHub, import the repo in Vercel, then follow **SETUP.md** for the environment variables.

Pages:
- `index.html` — home (planet hero, how it works, stats, roadmap)
- `gpus.html` — GPU prices across 46 clouds + offers by cloud
- `pricing.html` — pricing cards, cost calculator, FAQ
- `developers.html` — x402 flow, endpoints, MCP
- `sandbox.html` — routing sandbox (simulation)
- `token.html` — $OBSYD, 0% emissions, buybacks
- `app.html` — the real app: wallet on Elysium, pay per job, results and receipts
- `api/` — backend: x402 payments on Elysium, Groq models, Vast.ai/RunPod GPUs, receipts
- `docs/` — the documentation, one page per topic (23 pages, search with ⌘K)
  To change a doc page, edit its file in `docs/` (the sidebar is repeated in each page).
- `assets/obsyd.css` — styles (Instrument Serif · Inter · JetBrains Mono, deep black + cream + sky blue, dark/light)
- `assets/obsyd.js` — sandbox, tables, calculator
- `assets/motion.js` — scroll animations (intro, page curtain, word reveals, card stack, parallax)
- `assets/data.js` — **settings to fill in**

## Settings (assets/data.js)
- `api`: your backend URL. When set, the GPU page reads `/api/v1/gpus` and `/api/v1/gpu/offers`
  and switches from "Sample data" to "Live feed". Until then it shows the indicative sample.
- `app`, `docs`, `x`: links for the buttons
- `ca`: $OBSYD contract address (the Copy buttons use it)
- `trade`: Montra link
- `margin`: 0.10 = cloud price + 10%

The sandbox is a browser simulation: it sends no payment and rents nothing.
