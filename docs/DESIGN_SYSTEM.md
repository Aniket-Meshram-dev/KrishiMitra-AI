# KrishiMitra AI — Unified Design System Specification

## 1. Design System Overview & Philosophy
The KrishiMitra AI design system is engineered specifically for Indian farmers and agricultural extension officers across Maharashtra. It fuses modern glassmorphism and ambient agricultural greens with strict WCAG AA accessibility, low-end mobile device optimization, and Devanagari typographic safety.

### Core Farmer-Friendly Principles
- **Touch-First Accessibility**: Every interactive target maintains a minimum height of 44px (`min-h-[44px]`, `h-11`), accommodating outdoor one-handed mobile usage.
- **Icon + Label Pairing**: Every action, status, and navigation control pairs a self-explanatory icon with a clear multilingual text label.
- **Devanagari Typographic Safety**: Line heights are set to `1.6` for Marathi (`mr`) and Hindi (`hi`), preventing matra clipping on characters like `र्`, `ु`, `ू`, `ौ`, and `ं`.
- **WCAG AA Contrast**: High-contrast ratios (> 4.5:1 for body text, > 3:1 for large headings and controls) in both light and dark modes.
- **Degraded Motion on Low-End Devices**: Respects `prefers-reduced-motion` and avoids heavy layer compositions on 2GB RAM Android phones.

---

## 2. Color Palette & Semantic Tokens

### Primary Brand Palette (Emerald Agritech)
- **Primary Base**: `oklch(0.52 0.15 145)` / `emerald-600` (Light), `oklch(0.62 0.18 145)` (Dark)
- **Primary Foreground**: Pure White `#FFFFFF`
- **Secondary (Soil & Earth)**: `oklch(0.96 0.01 85)` (Light), `oklch(0.25 0.03 85)` (Dark)
- **Accent (Golden Harvest)**: `oklch(0.78 0.12 85)` (Light), `oklch(0.68 0.1 85)` (Dark)

### Semantic Indicators
- **Success (Healthy Crop / Live Data)**: `oklch(0.62 0.18 145)` / `emerald-500`
- **Warning (Advisory Alert / Pre-monsoon)**: `oklch(0.78 0.15 75)` / `amber-500`
- **Destructive (Disease Infection / API Error)**: `oklch(0.577 0.245 27.325)` / `rose-600`
- **Info (Govt Schemes / Agmarknet Market)**: `oklch(0.6 0.1 200)` / `sky-500`

### Glassmorphism & Elevation Tokens
- **Glass Base**: `backdrop-blur-xl bg-card/80 border border-border/60 shadow-lg`
- **Ambient Glow Orbs**: Primary emerald (`from-primary/20 to-emerald-500/10 blur-[100px]`), Warm wheat (`from-amber-500/15 to-primary/10 blur-[120px]`), and Cyan highlight (`from-cyan-500/10 to-primary/5 blur-[80px]`).
- **Elevations**:
  - `shadow-xs`: Subtle borders and inputs.
  - `shadow-sm`: Form controls and secondary buttons.
  - `shadow-md`: Default cards and tables.
  - `shadow-xl`: Modal dialogs, sheets, and active metric cards.

---

## 3. Typography Scale

| Token | Class | Size | Line Height | Usage |
| :--- | :--- | :--- | :--- | :--- |
| **Display 2XL** | `text-4xl sm:text-6xl` | 36px / 60px | 1.15 | Hero landing titles |
| **Heading XL** | `text-3xl sm:text-4xl` | 30px / 36px | 1.25 | Section headers, page titles |
| **Heading LG** | `text-2xl sm:text-3xl` | 24px / 30px | 1.3 | Card headers, main dialog titles |
| **Heading MD** | `text-lg sm:text-xl` | 18px / 20px | 1.4 | Metric values, subheadings |
| **Body Default** | `text-base` | 16px | 1.6 (Devanagari safe) | Form labels, descriptions, chats |
| **Body Small** | `text-sm` | 14px | 1.5 | Secondary metadata, badges |
| **Caption** | `text-xs` | 12px | 1.4 | Timestamps, source attributions |

Fonts:
- `Inter`, `system-ui`: Latin glyphs.
- `Noto Sans Devanagari`: Primary Marathi (`mr`) and Hindi (`hi`) glyphs.

---

## 4. Spacing, Radius & Motion Tokens

### Radius Scale
- `rounded-full`: Badges, pill tabs, avatar icons, switches.
- `rounded-3xl` (24px): Dialogs, modal sheets, main hero cards.
- `rounded-2xl` (16px): Dashboard metric cards, feature cards, tables.
- `rounded-xl` (12px): Buttons, form inputs, select dropdowns, search bars.
- `rounded-lg` (8px): Inner tooltips, tag items.

### Motion Tokens
- **Transition Easings**: `ease-out`, `cubic-bezier(0.16, 1, 0.3, 1)`
- **Standard Durations**:
  - Micro-interactions (hover, active tap): `150ms - 200ms`
  - Dialog / Sheet entrances: `200ms - 300ms`
  - Shimmer pulse / skeleton: `2000ms infinite linear`
- **Micro-Interaction Scale**:
  - Hover: `scale(1.02)`
  - Active Tap: `scale(0.98)`
- **GPU Exclusivity**: Only `transform` and `opacity` are animated to preserve 60fps on mobile.
- **Accessibility Fallback**:
  ```css
  @media (prefers-reduced-motion: reduce) {
    *, ::before, ::after {
      animation-duration: 0.001ms !important;
      transition-duration: 0.001ms !important;
    }
  }
  ```

---

## 5. Standard Reusable Components Catalog

1. **`Button`** (`client/components/ui/button.tsx`):
   - Variants: `default` (emerald gradient shadow), `outline` (border-primary/20 backdrop-blur), `secondary`, `destructive`, `ghost`, `link`.
   - Guaranteed minimum tap target: `min-h-[44px]` with `rounded-xl`.
2. **`Input` & `Textarea`** (`client/components/ui/input.tsx`, `client/components/ui/textarea.tsx`):
   - `h-11 min-h-[44px] rounded-xl px-4 text-base md:text-sm bg-background/80 backdrop-blur-xs border-input`.
   - Focus ring: `focus-visible:border-primary focus-visible:ring-primary/20 focus-visible:ring-[3px]`.
3. **`Select`** (`client/components/ui/select.tsx`):
   - Trigger: `min-h-[44px] rounded-xl px-4 bg-background/80`.
   - Content: `rounded-2xl border-border/60 bg-popover/95 backdrop-blur-xl shadow-xl`.
4. **`Badge`** (`client/components/ui/badge.tsx`):
   - Variants: `default`, `pill`, `success`, `warning`, `info`, `destructive`, `outline`.
   - Rounded-full with clean icon support.
5. **`Card`** (`client/components/ui/card.tsx`):
   - `rounded-2xl border-border/60 bg-card/90 backdrop-blur-sm shadow-sm`.
6. **`GlassCard`** (`client/components/ui/glass-card.tsx`):
   - `rounded-2xl border border-border/60 bg-card/80 backdrop-blur-xl shadow-lg` with optional ambient glow.
7. **`MetricCard`** (`client/components/ui/metric-card.tsx`):
   - Standard KPI widget with icon container, headline figure, subtitle, and optional trend.
8. **`EmptyState`** (`client/components/ui/empty-state.tsx`):
   - Dedicated component for 0-record states, with icon, title, description, and primary CTA.
9. **`ErrorState`** (`client/components/ui/error-state.tsx`):
   - Dedicated error component with warning icon, localized error message, source attribution, and retry callback.
10. **`Skeleton`** (`client/components/ui/skeleton.tsx`):
    - Smooth GPU shimmer overlay across `rounded-xl` surfaces.
11. **`Dialog` & `Sheet`** (`client/components/ui/dialog.tsx`, `client/components/ui/sheet.tsx`):
    - Backdrop: `bg-black/60 backdrop-blur-sm`.
    - Body: `rounded-3xl bg-card/95 backdrop-blur-2xl border border-border/70 shadow-2xl`. Focus trapped and accessible close button.
12. **`Tabs`** (`client/components/ui/tabs.tsx`):
    - Pill list with `min-h-[44px] rounded-2xl p-1.5`, active tabs rendered with primary emerald fill.
13. **`Switch` & `Toggle`** (`client/components/ui/switch.tsx`, `client/components/ui/toggle.tsx`):
    - Touch-safe toggles with smooth pill transitions and high-contrast checked states.
