# Design System: My Project (8-Theme System)

Built from the user's UI/UX Design Showcase presets and `ui-ux-pro-max` (`AI-Native UI`, `colors.csv`, `styles.csv`, `ux-guidelines.csv`).

## Themes Included (8 Presets)
1. **Apple Bento** (Default — Minimal Dark `#09090B` + `#18181B` + `#FAFAFA`, rounded Bento geometry)
2. **Glassmorphism** (Dark Frosted — Indigo/magenta radial backdrop + `backdrop-filter: blur(20px)`)
3. **Neo-Brutalism** (Bold Pop — `#FEF08A` warm yellow canvas, `2px` black borders, hard offset `4px` shadow, `#F43F5E` pop pink, `Space Grotesk`)
4. **Neumorphism** (Soft 3D UI — `#E0E5EC` soft tactile surfaces with dual opposing 3D shadows & `#6366F1` accent)
5. **Modern SaaS** (Clean Light — `#F8FAFC` + `#FFFFFF` + `#4F46E5` Indigo)
6. **Minimal Luxury** (Editorial Serif — `#FAF7F2` cream stone + `#A16207` gold/bronze + `Playfair Display` headings)
7. **OLED Studio** (Pure Black — `#000000` canvas + `#0C0C0C` surface + `#38BDF8` sky accent)
8. **Aurora Slate** (Studio Violet — `#0F172A` + `#192134` + `#8B5CF6` studio violet)

## Accessibility & Contrast
- All 8 themes maintain >= 4.5:1 text contrast between `--text-primary` and `--bg-canvas` / `--bg-surface`, and between `--on-accent` and `--accent`.
- Uses `lucide-react` SVG icons, visible `:focus-visible` outlines, keyboard Escape support, and `prefers-reduced-motion` compliance.
