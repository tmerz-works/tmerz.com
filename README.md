# tmerz.com

An interactive personal portfolio website featuring a procedurally generated city map with pan, zoom, and marker editing capabilities.

## 🌐 Live Website

My page is live at [https://tmerz.com/](https://tmerz.com/).

Deploy Status: [![Netlify Status](https://api.netlify.com/api/v1/badges/8eaf3811-3293-4750-8f87-a8d5300818ce/deploy-status)](https://app.netlify.com/projects/tmerz/deploys)

The Develop Branch Preview: [https://tmerz-works.github.io/tmerz.com/](https://tmerz-works.github.io/tmerz.com/)

## ✨ Features

### Interactive Map
- **Procedural Generation**: Each page load generates a unique city layout with streets, buildings, parks, and a river
- **Districts**: Old town (dense, winding, small houses), residential and industrial areas (straight streets, large halls)
- **Day & Night**: Without a saved choice the theme follows the local time (dark from 19:00 to 7:00); at night windows and street lamps light up
- **Living Map**: Traffic moves along the streets and the river flows
- **Pan & Zoom**: Navigate the map with mouse drag/scroll, touch gestures (pinch-to-zoom on mobile) or the keyboard
- **Movable Markers**: Desktop users can enable edit mode to reposition social link markers
- **Responsive Design**: Optimized for desktop, tablet, and mobile devices

### Languages
- English and German; without a choice the browser's language decides
- Switch with `S` or the button in the card; the choice is stored

### Accessibility
- All links are also available as a plain list ("Show all links as a list" or `L`)
- Full keyboard use: arrow keys, `+`/`-`, Tab through the markers, `?` for help
- `prefers-reduced-motion` stops all animation; the canvas then only redraws on change

### Map Generation
- Organic road networks with major and minor streets
- Meandering river that influences road placement
- Buildings and parks placed along roads
- Smart marker placement that avoids UI elements

### User Interface
- **Dark/Light Mode**: Toggle between themes with smooth transitions
- **Edit Mode** (Desktop only): Drag and reposition social link markers
- **Keyboard Shortcuts**:
  - Arrow keys - Move the map
  - `+` / `-` - Zoom in / out
  - `Tab` / `Enter` - Go to / open a link marker
  - `L` - Show all links as a list
  - `R` - Regenerate the map
  - `M` - Toggle dark/light mode (stored as your choice)
  - `S` - Switch language (Deutsch / English)
  - `E` - Toggle marker edit mode (desktop only)
  - `?` - Show the shortcut help
- **Visual Feedback**: Drag handles, tooltips, and hover effects

## 🎨 Design

- Custom glassmorphism UI with backdrop blur effects
- Gradient backgrounds with radial color overlays
- Animated grain texture overlay
- Responsive typography and spacing
- Pin-style markers with icons for social links

## 🛠️ Technology

- **Vite** - For fast development and optimized builds
- **TypeScript** - For type-safe development
- **Bun** - Fast JavaScript runtime and package manager
- **Canvas API** - For rendering the procedural map
- **localStorage** - Persists an explicit theme choice
- **CSS Custom Properties** - For theme switching and responsive design
- **bun test** - Tests for the map generator (seeded, reproducible)
- **Lighthouse CI** - Score checks on every pull request
- **GitHub Actions** - Automated CI (typecheck, tests, build, Lighthouse) and CD (GitHub Pages)

## 🎯 Map Generation Algorithm

All randomness comes from one seed (`src/generator/rng.ts`), so a seed always produces the same city.

1. **River Generation**: Creates a meandering river across the map
2. **Districts**: Low-frequency noise assigns old town, residential or industrial to each area
3. **Road Network**: Grid-based roads with noise-based variations; density and curves depend on the district; only major roads cross the river, as bridges
4. **Buildings**: Placed along roads, sized by district, some with lit windows
5. **Parks**: Green spaces in grid cells, avoiding roads and buildings
6. **Street Lamps**: Along major roads
7. **Marker Placement**: Social links positioned on the initial viewport with minimum spacing

### Code Layout

- `src/generator/` - city generation, no DOM access (tested)
- `src/render/` - canvas drawing, with a cached layer for the still parts
- `src/input/` - camera, mouse/touch, keyboard
- `src/ui/` - card, markers, dialogs, theme, reduced motion
- `src/content/` - places on the map (`places.ts`) and icons
- `src/i18n/` - texts in English and German, language detection

### Adding a Place

Add one record to `PLACES` in `src/content/places.ts`: an `id`, a `kind`
(`social`, `project`, `station` or `post`), a `title` (one string or
`{ en, de }`) and a `url`. The marker, the link list and the icon follow from
the record; no other code changes.

## 🚀 Getting Started

### Prerequisites

- [Bun](https://bun.sh/) installed on your machine.

### Installation

```bash
# Install dependencies
bun install
```

### Development

```bash
# Start development server
bun run dev
```

### Build

```bash
# Typecheck the code
bun run typecheck

# Run the tests
bun test

# Build for production
bun run build

# Preview the production build
bun run preview
```

## 🔀 Branches & Releases

- `develop` - integration branch. Feature branches are merged here via pull request. Every push deploys the preview to GitHub Pages.
- `master` - production. Merging `develop` into `master` deploys [tmerz.com](https://tmerz.com/) via Netlify.
- Each push to `master` is tagged `vYYYY.M.N` (e.g. `v2026.12.0`) and gets a [GitHub release](https://github.com/tmerz-works/tmerz.com/releases) with notes generated from the merged pull requests; these releases are the changelog.

## 📄 License

Personal portfolio website for Tobias Merz.

## 🔗 Contact

- Email: info@tmerz.com
- GitHub: [@tobi238](https://github.com/tobi238)
- LinkedIn: [tobiasmerz](https://www.linkedin.com/in/tobiasmerz)
- Xing: [Tobias_Merz14](https://www.xing.com/profile/Tobias_Merz14/cv)
