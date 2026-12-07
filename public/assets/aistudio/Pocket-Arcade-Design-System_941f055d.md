# Pocket Arcade Design System

**Version 1.0 · Source: Home · Tablet (760×1180) and Home · Phone (390×844)**
**Scope:** Obsidian Hub homepage, reusable for subject notes, planner, and future projects.
**Excluded on purpose:** pixel-grid icons. Icons in this system are smooth line icons (see §9). The pixel look survives only in tiny type labels, stepped progress bars, and the checker strip.

---

## 1. Concept and principles

**Concept:** a calm study dashboard dressed as a **player ID badge**. The hero is the badge; everything below is a clean set of soft tiles.

**Personality:** tactile, tidy, a little cheeky. Playful but not childish. Modern but with character.

**Principles**

1. **Calm base, one loud moment.** Only the hero is saturated and shaped. Everything else is paper-toned tiles.
2. **Structure before decoration.** Hierarchy comes from size, position and spacing first; texture comes last.
3. **One star per screen.** One hero, one primary action, one overdue emphasis.
4. **Soft objects, crisp details.** Squircle and rounded forms, with small crisp accents (labels, step bars, checker strip).
5. **Readable first.** Body text ≥ 13px, interactive targets ≥ 44px, meaning never carried by color alone.
6. **Touch first.** Designed for a tablet and phone; no hover-dependent features.
7. **Texture is a seasoning.** Halftone appears on a few shapes per screen, never on text areas.

---

## 2. Design tokens

### 2.1 Color

Roles, not decoration. Each subject hue has three tones: **solid** (rings, bars, dots), **deep** (text and icons on soft fills), **soft** (fills).

| Role | Token | Value | Use |
|---|---|---|---|
| Ground | `--g` | `#FFFCF0` | Page background |
| Paper | `--pa` | `#F4F0E6` | Tile background |
| Line | `--ln` | `#E7E1D2` | Borders, dividers |
| Ink | `--ink` | `#231F1C` | Primary text |
| Muted | `--mu` | `#6B665F` | Secondary text, labels |
| White | | `#FFFFFF` | Nested rows on tiles |
| Primary solid | `--t` | `#C9582E` | Primary actions, active tab line, overdue accents |
| Primary deep | `--td` | `#A63E1A` | Text on primary-soft |
| Primary soft | `--ts` | `#FBD9C9` | Primary chips, avatar fill |
| Teal solid | `--k` | `#2A9D9A` | Checkboxes, secondary accents |
| Teal deep | `--kd` | `#17706E` | Text on teal-soft |
| Teal soft | `--ks` | `#D3EEEC` | Secondary chips |
| Violet solid / deep / soft | `--v` / `--vd` / `--vs` | `#6B5BD6` / `#4B3FB0` / `#E3E0FA` | Subject tag |
| Green solid / deep / soft | `--gn` / `--gd` / `--gs` | `#4F9A63` / `#2F6B41` / `#DCEFE0` | Subject tag |

**Hero-only colors:** gradient `#D0603A → #B84A22` (135°), tab `#8E3414`, accent bar `#F2A27E`, light text `#FFE3D6`, inset panel `rgba(80,20,5,.20)`.

**Usage rules**

- Terracotta leads. Teal supports. Violet and green exist only to distinguish subjects.
- **Overdue** is the only state that uses terracotta text for a number in the stats tile.
- Never put solid-tone text on soft fills; use the deep tone.
- Max 2 hues per tile besides neutrals.

### 2.2 Typography

| Role | Family | Weight | Size / line-height | Notes |
|---|---|---|---|---|
| Display | Fredoka | 600 | 42 (tablet) · 30 (phone) / 1.05 | Greeting only |
| Number | Fredoka | 600 | 26 tablet · 22 phone / 1 | Stats, week keys, goal |
| Title | Fredoka | 600 | 20 / 1.15 | Tile titles ("No quiz scheduled") |
| Subhead | Nunito | 800 | 16 / 1.2 | Task and lesson names |
| Body | Nunito | 700 | 15 / 1.3 | Hero sub-line, tabs |
| Small | Nunito | 500–700 | 12–13 / 1.3 | Meta, helper text |
| Micro label | Pixelify Sans | 500 | 11 / 1, uppercase, +0.12em | Section labels, status labels |

- Vault fallback: your theme heading font (Creato Display) can replace Fredoka; keep numbers on the same face.
- Micro labels are **labels only**, never paragraphs, never below 10px.
- Use sentence case for text, uppercase only for micro labels.

### 2.3 Spacing

4px base. Allowed values: **4 · 8 · 12 · 16 · 24 · 32**.

| Use | Value |
|---|---|
| Page padding, tablet | 24 |
| Page padding, phone | 12 top/bottom, 16 sides |
| Gap between tiles | 16 (tablet) · 12 (phone) |
| Tile padding | 16 |
| Gap inside rows (icon ↔ text) | 12–16 |
| Gap between chips | 4–8 |
| Hero inner padding | 22/26 tablet · 18 phone |

### 2.4 Radius and shape

| Token | Value | Use |
|---|---|---|
| `--r-tile` | 22px | Tiles |
| `--r-row` | 18px | Nested rows on a tile |
| `--r-key` | 14px | Week keys |
| `--r-panel` | 18px | Inset panels |
| `--r-pill` | 999px | Pills, dock |
| Squircle | `border-radius: 34%` plus `corner-shape: squircle` where supported | Icon chips, avatar |
| Hero | TL diagonal cut, BR stepped notch, TR and BL rounded 28 | ID badge only |

### 2.5 Borders and elevation

| Level | Style | Use |
|---|---|---|
| Flat | none | Chips, text |
| Tile | `1.5px solid var(--ln)` + `0 4px 14px rgba(35,31,28,.07)` | Standard tiles |
| Key pressed | `0 3px 0 rgba(0,0,0,.2)` | Selected week key; also play button `0 3px 0 var(--td)` |
| Floating | `0 8px 24px rgba(35,31,28,.14)` | Dock |
| Hero | `filter: drop-shadow(0 8px 10px rgba(120,45,15,.22))` | Hero (use filter, because clip-path removes box-shadow) |

Rule: soft borders and gentle shadows. No hard black outlines.

### 2.6 Motion

| Token | Value | Use |
|---|---|---|
| `--t-press` | 120ms | Press and release |
| `--t-state` | 200ms | Selection, tab change |
| `--t-enter` | 320ms | Tile entry |
| Easing | `cubic-bezier(.3,1.5,.5,1)` | Springy press only |
| Stagger | 40ms per tile, max 6 | First load |

All motion off under `prefers-reduced-motion`.

---

## 3. Visual motifs

### 3.1 The ID badge (hero shape)

Dynamic silhouette, built from a single `clip-path`:

```
polygon(
  0 36px, 36px 0, 100% 0,
  100% calc(100% - 26px),
  calc(100% - 9px) calc(100% - 26px),
  calc(100% - 9px) calc(100% - 9px),
  calc(100% - 26px) calc(100% - 9px),
  calc(100% - 26px) 100%,
  0 100%
)
```

Plus `border-radius: 0 28px 0 28px`. Parts: lanyard tab with slot, slanted accent bar, header row, avatar, greeting, week-goal meter, week panel, checker strip.

### 3.2 Halftone gradient

A dot pattern that fades diagonally, drawn on a pseudo-element in the shape's own `currentColor`.

```css
.ht{position:relative;overflow:hidden}
.ht::after{
  content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;
  background:radial-gradient(circle,currentColor 1.2px,transparent 1.7px) 0 0/6px 6px;
  opacity:.4;
  -webkit-mask-image:linear-gradient(135deg,#000 0,transparent 80%);
          mask-image:linear-gradient(135deg,#000 0,transparent 80%);
}
```

Apply to: avatar, the big shape behind the hero's right side, stat icon chips, the play chip, the quiz tile chip, dock chips, subject chips. Do not apply to tiles, text, rows, or buttons with labels.
Limit: **max 8 halftone shapes per screen**; one should be large, the rest small.

### 3.3 Checker strip

12px strip along the hero's bottom edge:
`background: repeating-conic-gradient(rgba(0,0,0,.28) 0 25%, transparent 0 50%) 0 0/10px 10px`. Hero only.

### 3.4 Barcode

`repeating-linear-gradient(90deg, currentColor 0 2px, transparent 2px 4px, currentColor 4px 5px, transparent 5px 8px)`, 56×14px, tinted `#FFE3D6`. Decorative, `aria-hidden`.

### 3.5 Stepped bars

Blocks of 8px height, 3px gap, radius 3px, equal width. Filled = solid tone, empty = soft tone. Used for lesson progress, subject progress, weekly goal (7 blocks, translucent on the hero).

---

## 4. Layout

### 4.1 Tablet (760 wide, portrait)

| Row | Content | Columns | Height |
|---|---|---|---|
| 1 | ID hero | full | ~250 (+18 lanyard) |
| 2 | Stats tile | full, 4 equal cells | ~100 |
| 3 | Next quiz · Continue | 5fr / 7fr | 96 |
| 4 | Queue · Subjects | 7fr / 5fr | 470 |
| Float | Dock | centered, 24 from bottom | ~84 |

Reserve about 110px of bottom space so the dock never covers content.

### 4.2 Phone (390 wide)

Single column in this order: hero → stats → Continue → Queue (scrolls) → Subjects (horizontal row or list) → dock.

- Hero week panel: no arrows and no goal meter (keys only).
- Dock labels 10px, items 52px wide, chips 38px.
- Queue sits below the fold; page scrolls with the dock fixed.

### 4.3 Grid rules

- Tablet is a 12-column bento; phone is 1 column with optional 2-up pairs.
- Max **three tile sizes** per screen.
- Equal-height tiles in a row (grid `align-items: stretch`).
- Inside a tile: label row → content → optional footer. Nothing floats freely.
- Empty space is allowed; filler is not.

---

## 5. Components

Each spec lists anatomy, states and rules.

### 5.1 ID hero

- **Anatomy:** lanyard tab, header row (`PLAYER 01 · date`, ID, barcode), squircle avatar, greeting, status line, streak button, week-goal meter (tablet), week panel, checker strip.
- **Content rules:** greeting reflects time of day; status line states tasks and overdue count; no more than 3 text lines.
- **States:** streak button shows "Start a streak" (0) or "N-day streak" (active).
- **Don't:** add more than one illustration; put long text on the gradient.

### 5.2 Week panel and keys

- Inset panel: radius 18, padding 10, gap 8.
- Key: flex 1, radius 14, label (micro, 10px), number (Fredoka 20/17), indicator dot 5px.
- **States:** default (white 14% fill), selected (white fill, deep-primary text, pressed shadow), has-items (dot visible), today (selected by default).
- Tablet shows "Dec 7 – 13" with round prev/next buttons (32px; visual size, 44px touch area via padding).

### 5.3 Stats tile

- 4 equal cells, 1.5px dividers, padding 16/0 (tablet), 12/0 (phone).
- Cell: squircle icon chip (40/36) → number (Fredoka) → label (12/11).
- Number color: ink by default; **Overdue** primary-deep; **To review** teal-deep.
- Tappable: each cell opens its filtered list in the Queue.

### 5.4 Standard tile

Paper background, `--r-tile`, border + soft shadow, padding 16. Optional header: micro label left, count right.

### 5.5 Next quiz tile

Squircle chip with Pip (56) → micro label "Next quiz" → title → helper. **Empty state:** "No quiz scheduled" with helper "Add a date to a lesson's quiz property."
**Filled state:** title = quiz name, big countdown number replaces helper, stepped bar shows lessons done.

### 5.6 Continue tile

Primary squircle play button (56, pressed shadow) → label → lesson title → 5-step progress → chevron. Whole tile is the touch target.

### 5.7 Queue tile

- Header: "Queue" label + "N to do".
- **Segmented tabs:** Focus (count), Review (count), Recent; active tab has a 3px primary underline; counts are pills.
- **Filter chips:** Now, Today, Overdue, Soon, Later; selected = primary-soft fill and primary-deep text; unselected = muted text, no fill. Chip height ≥ 32 with 44 hit area.
- **Task row:** white row, radius 18, padding 14: 24px teal ring checkbox, title (800/16), meta row with status pill and tag.
- **Footer:** Pip + "That's everything for now" pinned to the tile bottom.

### 5.8 Subject row

White row, radius 18, flex 1 so rows share height: squircle chip (40) → name (800/15) + percent micro label → lesson line → stepped bar (6). One hue per subject; hue never changes.

### 5.9 Pills and chips

| Type | Fill | Text |
|---|---|---|
| Overdue | primary-soft | primary-deep |
| Due / planned | teal-soft | teal-deep |
| Subject tag | subject-soft | subject-deep |
| Count | tone-soft | tone-deep |

Height ~24, padding 3×10, 12px 800 weight. Text always states the status (never color alone).

### 5.10 Buttons

| Type | Spec |
|---|---|
| Primary | Primary solid fill, white text, pressed edge `0 3px 0 var(--td)`, min height 44 |
| Hero action | Translucent white 20%, white text, pill, leading round chip with icon |
| Secondary | White fill, `--ln` border, ink text |
| Round icon button | 44px circle; visual may be 32 with padding |

Press: translateY(3px) and remove the pressed edge, 120ms.

### 5.11 Dock

Floating pill, 6 items (Nursing, Tasks, Movies, Games, Budget, Projects). Item = squircle chip (42, or 38 on phone) over an 11px label (10px phone), alternating primary-soft and teal-soft. **Active item:** ink fill, white icon, bold label. Tablet: 60px items; phone: 52px items; centered 24 (tablet) / 10 (phone) from the bottom.

### 5.12 Avatar

Squircle 96 (tablet) / 68 (phone), primary-soft fill with primary halftone, 3px translucent white ring, Pip centered.

### 5.13 Empty state (reusable)

Pip (30–56px) + one line, friendly and short. Max one action.

---

## 6. Mascot: Pip

- **Role:** empty states, small rewards, avatar default. Never a decorative sticker on every tile.
- **Form (use a smooth vector, not a pixel sprite):** circle body, two dot eyes, curved smile, one rounded square antenna in the secondary hue.
- **Variants:** teal body + primary antenna (default); primary body + teal antenna (alt tile).
- **Sizes:** 30 · 44 · 56 · 96.
- Keep expressions to two: neutral and happy.

---

## 7. Content and UX writing

- **Voice:** warm, short, direct. Verbs first on buttons ("Start a streak", "Continue").
- **Status lines:** "1 task to do · 1 overdue". Use middle dot separators.
- **Empty states:** say what's missing and how to fix it in one sentence.
- **Numbers:** always paired with a label ("66 · To review").
- **Dates:** "Overdue · Nov 30", "Dec 7 – 13". No ordinal suffixes.
- **No jokes in errors or overdue states.** Playfulness lives in rewards and empty states.

---

## 8. States and interaction

| State | Treatment |
|---|---|
| Default | As specced |
| Pressed | Move down 3px, drop the pressed edge, 120ms |
| Selected | Fill change + shape/underline change (not color alone) |
| Focus (keyboard/stylus) | 3px outline in teal solid, 2px offset |
| Disabled | 45% opacity, no pressed edge |
| Overdue | Primary-soft pill + primary-deep number; the row never turns red as a whole |
| Complete | Checkbox fills teal with a check; title gets 60% opacity (no strikethrough on tablet) |
| Loading | Tile skeleton (paper tone, 1.2s soft pulse) |

**Rewards (optional):** count-up on stats at first load; a small sparkle on completing the last task of the day. One reward per action, 320ms.

---

## 9. Iconography (smooth line icons only)

- **Style:** 24px grid, 2px stroke, round caps and joins, no fills, optical padding 2px.
- **Source:** Lucide (already used by Obsidian) so icons match the rest of the vault: `stethoscope`, `circle-check`, `clapperboard`, `gamepad-2`, `banknote`, `box`, `calendar-check`, `triangle-alert`, `flame`, `book-open`, `play`, `chevron-left`, `chevron-right`, `search`, `sliders-horizontal`.
- **In chips:** icon 20–22px centered in a 36–42px squircle; icon color = chip's deep tone.
- **Don't:** use filled, emoji, or pixel-grid icons. Don't mix stroke widths.

---

## 10. Accessibility

- Body text 4.5:1 minimum; large text (≥ 24px or ≥ 18.7px bold) 3:1.
- **Hero contrast:** white on `#D0603A` measures about 3.9:1, which is fine only for large text. For small text on the hero, start the gradient at `#C9582E` (about 4.6:1) and keep light labels at `#FFE3D6` or white.
- Touch targets ≥ 44×44 with padding where the visual is smaller.
- All icon-only buttons need `aria-label`.
- Status is always text plus shape or position.
- Decorative items (barcode, checker, halftone, big shape) are `aria-hidden`.
- Respect `prefers-reduced-motion` and font scaling to 130% without clipping (use min-height, not fixed height, on rows).

---

## 11. Implementation (HTML, CSS, JS)

### 11.1 Tokens

```css
:root{
  /* neutrals */
  --g:#FFFCF0; --pa:#F4F0E6; --ln:#E7E1D2; --ink:#231F1C; --mu:#6B665F;
  /* primary */
  --t:#C9582E; --td:#A63E1A; --ts:#FBD9C9;
  /* teal */
  --k:#2A9D9A; --kd:#17706E; --ks:#D3EEEC;
  /* subject extras */
  --v:#6B5BD6; --vd:#4B3FB0; --vs:#E3E0FA;
  --gn:#4F9A63; --gd:#2F6B41; --gs:#DCEFE0;
  /* shape + elevation */
  --r-tile:22px; --r-row:18px; --r-key:14px; --r-pill:999px;
  --sh:0 4px 14px rgba(35,31,28,.07);
  --t-press:120ms; --t-state:200ms; --t-enter:320ms;
}
```

### 11.2 Base classes

```css
.pa-tile{background:var(--pa);border:1.5px solid var(--ln);border-radius:var(--r-tile);box-shadow:var(--sh);padding:16px;box-sizing:border-box}
.pa-chip{display:flex;align-items:center;justify-content:center;flex:none;border-radius:34%;corner-shape:squircle}
.pa-pill{display:inline-block;border-radius:var(--r-pill);padding:3px 10px;font-weight:800;font-size:12px;line-height:1.3}
.pa-label{font-family:"Pixelify Sans",monospace;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--mu);line-height:1}
.pa-steps{display:flex;gap:3px}.pa-steps i{flex:1;height:8px;border-radius:3px}
.pa-press{transition:transform var(--t-press) cubic-bezier(.3,1.5,.5,1),box-shadow var(--t-press)}
.pa-press:active{transform:translateY(3px);box-shadow:none}
@media (prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}
```

### 11.3 Hero

```html
<section class="pa-hero-wrap">
  <i class="pa-lanyard"></i><i class="pa-slot"></i><i class="pa-bar"></i>
  <div class="pa-id">
    <div class="pa-halftone-shape pa-ht" aria-hidden="true"></div>
    <header><span class="pa-label">Player 01 · Mon Dec 7</span><span class="pa-barcode" aria-hidden="true"></span></header>
    <div class="pa-id-main">
      <div class="pa-avatar pa-ht"><!-- Pip --></div>
      <div><h1>Good morning</h1><p>1 task to do · 1 overdue</p><button class="pa-hero-btn">Start a streak</button></div>
      <div class="pa-goal"><span class="pa-label">Week goal</span><b>0 / 7 days</b><div class="pa-steps"><!-- 7 --></div></div>
    </div>
    <div class="pa-week"><!-- 7 .pa-key --></div>
    <div class="pa-checker" aria-hidden="true"></div>
  </div>
</section>
```

```css
.pa-hero-wrap{position:relative;padding-top:18px;filter:drop-shadow(0 8px 10px rgba(120,45,15,.22))}
.pa-id{position:relative;overflow:hidden;color:#fff;padding:22px 26px 0;background:linear-gradient(135deg,#C9582E,#B84A22);
  border-radius:0 28px 0 28px;
  clip-path:polygon(0 36px,36px 0,100% 0,100% calc(100% - 26px),calc(100% - 9px) calc(100% - 26px),calc(100% - 9px) calc(100% - 9px),calc(100% - 26px) calc(100% - 9px),calc(100% - 26px) 100%,0 100%)}
.pa-lanyard{position:absolute;top:0;left:44px;width:96px;height:26px;background:#8E3414;border-radius:12px 12px 0 0}
.pa-slot{position:absolute;top:7px;left:70px;width:44px;height:8px;border-radius:99px;background:#FFE3D6;opacity:.85}
.pa-bar{position:absolute;top:0;left:156px;width:64px;height:26px;background:#F2A27E;transform:skewX(-24deg)}
.pa-checker{height:12px;margin:14px -26px 0;background:repeating-conic-gradient(rgba(0,0,0,.28) 0 25%,transparent 0 50%) 0 0/10px 10px}
.pa-week{display:flex;gap:8px;padding:10px;border-radius:18px;background:rgba(80,20,5,.2)}
.pa-key{flex:1;border-radius:14px;text-align:center;padding:7px 0;background:rgba(255,255,255,.14)}
.pa-key[aria-pressed="true"]{background:#fff;color:var(--td);box-shadow:0 3px 0 rgba(0,0,0,.2)}
```

### 11.4 JS behaviors

```js
// Count-up for stat numbers
function countUp(el, to, ms = 600){
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = to; return; }
  const t0 = performance.now();
  const tick = t => { const p = Math.min(1, (t - t0) / ms);
    el.textContent = Math.round(to * p); if (p < 1) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}
// Week keys (single select)
document.querySelectorAll('.pa-key').forEach(k => k.addEventListener('click', () => {
  document.querySelectorAll('.pa-key').forEach(x => x.setAttribute('aria-pressed', 'false'));
  k.setAttribute('aria-pressed', 'true');
}));
// Staggered entry
document.querySelectorAll('.pa-tile').forEach((t, i) => t.style.animation = `pa-in 320ms ${i * 40}ms both`);
```

```css
@keyframes pa-in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
```

### 11.5 Obsidian notes

- Put the CSS in `.obsidian/snippets/pocket-arcade.css` and scope everything under a wrapper class (e.g. `.pa`) so normal notes are untouched.
- Render the layout from `dataviewjs` into `dv.container`, with `dv.container.classList.add('pa')`.
- Data sources: Tasks and TaskForge for the queue and counts; daily notes for streak and week dots; lesson frontmatter (`quiz`, `status`) for the quiz and Continue tiles.
- Prefer Obsidian CSS variables as fallbacks for text and background so light/dark and Style Settings still work.
- Avoid heavy blur and large shadows on tablet; the design uses none.
- `clip-path` removes box-shadow, so keep the drop shadow on the wrapper using `filter`.
- Test in a narrow pane; tiles use `min-width:0` to avoid overflow.

---

## 12. Responsive rules

| Width | Behavior |
|---|---|
| ≥ 700 | Tablet layout; 2-column rows; goal meter and week arrows visible |
| 480–699 | Tablet rows collapse to 1 column; hero keeps panel arrows hidden |
| < 480 | Phone layout; dock labels 10px; keys 17px numbers |

Rules: heights are minimums, not fixed; text may wrap to two lines in rows; never hide status information at small sizes (hide decoration first: big halftone shape, barcode, goal meter).

---

## 13. Do and don't

**Do**
- Keep the hero as the single shaped, saturated element.
- Use stepped bars for any progress.
- Pair every number with a label.
- Let tiles in a row share a height.

**Don't**
- Add a second notched or badge-shaped component.
- Use halftone on text areas or more than 8 shapes.
- Use hard black outlines or heavy shadows.
- Use pixel-grid icons (this system uses smooth line icons).
- Color a whole row red for overdue.

---

## 14. Reuse and extension

- **New screens:** keep the tile grid, tab-and-chip pattern, stepped bars; replace the hero with a compact header (no lanyard) on inner pages, or keep the ID badge for the main hub only.
- **New subject hue:** add solid/deep/soft triplet; check deep-on-soft contrast ≥ 4.5:1.
- **New project:** keep tokens for shape, spacing, type and motion; swap the primary hue triplet and mascot.
- **Notes inside Obsidian (optional layer):** a ruled-paper treatment was explored and can be scoped to note content only; it is not part of this system.

---

## 15. QA checklist

- [ ] Spacing uses only 4/8/12/16/24/32.
- [ ] One hero, one primary action on screen.
- [ ] Halftone on ≤ 8 shapes, none on text areas.
- [ ] Text contrast ≥ 4.5:1 (check hero small text).
- [ ] Touch targets ≥ 44px.
- [ ] Status never conveyed by color alone.
- [ ] Tiles in a row have equal height.
- [ ] Dock does not cover content (bottom padding ≥ 110 on tablet).
- [ ] Icons are smooth line icons from one family and one stroke width.
- [ ] Reduced-motion tested.
- [ ] Phone and tablet both reviewed.
