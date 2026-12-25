# Hit the Sweet Spot 🎯

A daily open-ended trivia browser game where you aim for a **target middle-popularity zone** — not too obvious, not too obscure.

**Live demo:** https://rafytaf.github.io/sweet-spot-game/

## Features
- **Sweet Spot Mechanic:** 5 timed rounds (30s each) with a shifting target popularity band (e.g., 12%–22%) and exact bullseye center.
- **Suspenseful Reveal Gauge:** Smooth animated needle sweep, tier-distinct visual glow & Web Audio synthesized chimes, plus celebratory Dead Center sparks.
- **Smart Typo Matching:** Handles accents, aliases, plurals, and first-letter typos (`Kroatia` → `Croatia`) with Enter-to-confirm suggestions, while rejecting false-positive collisions (`Lagos` ↛ `Laos`, `Portland` ↛ `Poland`).
- **Extensive Answer Database:** **2,170 real entries** across **8 categories** (Countries, Dog Breeds, Chemical Elements, World Cities, Animals, Sports, Musical Instruments, Fruits & Vegetables).
- **Daily + Practice Modes:** Deterministic `America/New_York` daily runs, localStorage streak & stats tracking, spoiler-free emoji share cards, and unlimited Practice mode.
- **Mobile-First PWA:** Installable home-screen web app with iOS-safe 16px inputs and responsive desktop/mobile layout.

## Development
```bash
npm install
npm test
npm run dev
npm run build
```
