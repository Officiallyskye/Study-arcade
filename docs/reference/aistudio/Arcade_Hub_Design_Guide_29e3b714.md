# Arcade Hub — Design Guide

## 1. Design direction

Evolve the existing homepage into a **retro arcade-inspired personal dashboard**. Keep the current layout and recognizable identity, but bring in the playful, layered visual language of the references.

The hub should feel like a personal digital arcade: one central control center leading to different spaces for studying, tasks, entertainment, games, budgeting, and projects.

## 2. Reference images

### Current homepage — preserve the foundation
![[Design Guide Assets/01-current-homepage.jpg]]

Keep the existing overall structure, including the hero, weekly schedule, subject decks, queue, and floating dock. Improve their presentation rather than replacing the whole layout.

### Playful graphic language
![[Design Guide Assets/02-camera-constellation-reference.jpg]]

Borrow the playful object-inspired graphics, oversized shapes, decorative stars, and expressive composition. Use these selectively as accents, not as clutter.

### Layered panels and cards
![[Design Guide Assets/03-layered-card-reference.jpg]]

Use overlapping panels, offset layers, depth, and carousel-like presentation to make featured content feel more dynamic.

### Handheld-console interaction
![[Design Guide Assets/04-retro-handheld-interface-reference.gif]]

Take inspiration from the handheld-console framing, screen-like panels, physical-looking controls, and compact game-inspired information displays.

## 3. Homepage application

- **Hero / main console:** Keep it as the visual anchor. Refine the frame with layered borders, offset shadows, small hardware details, and a compact status display. Use the open upper-right area for a restrained graphic or status element.
- **Featured activity:** Turn “Do This Now” into a mission panel. Consider a layered card, attached tabs, a prominent action control, and swipeable secondary cards for reminders or daily summaries.
- **Weekly schedule:** Treat the days as level selectors. Clearly distinguish the selected day, completed days, upcoming days, and days with deadlines.
- **Subject decks:** Develop the cards into collectible study cartridges. Show the subject, workload, progress, and status clearly. Keep the centered-card carousel with neighboring cards partially visible to suggest horizontal browsing.
- **Queue:** Make it feel like a control panel. Use compact mode/filter controls, structured task panels, and segmented progress indicators. Ensure the floating dock does not cover its content.
- **Floating dock:** Retain it as primary navigation. Give it a consistent outer frame, distinct icon areas, and a clear pressed/selected state. Respect mobile safe areas.

## 4. Extend the system to other sections

Use the same component rules, but give each area its own visual metaphor:

- **Study / Nursing:** medical-terminal details, checklists, study modules, and progress displays.
- **Tasks:** checklist and status-panel elements.
- **Movies:** film-strip, ticket, and screening motifs.
- **Games:** handheld-console screens, cartridges, and score displays.
- **Budget:** calculator-like controls and transaction panels.
- **Projects:** creative workspaces, folders, and modular boards.

The sections should feel related without looking like copies of one another.

## 5. Reusable design components

| Component | Purpose |
|---|---|
| Console Frame | Main container for prominent dashboard areas |
| Mission Card | Featured tasks, reminders, and priorities |
| Cartridge Card | Subjects, collections, and modules |
| Level Selector | Weekly navigation and progress |
| Screen Panel | Detailed content, statistics, and information |
| Control Button | Actions, filters, and navigation |
| Floating Dock | Primary navigation |
| Status Display | Counts, streaks, progress, and notifications |
| Decorative Layer | Background patterns, offset shapes, and accents |

## 6. Design principles

1. **Function first:** Every element should communicate information, provide an interaction, or reinforce the visual identity.
2. **Depth without clutter:** Use layers, shadows, and varied shapes while preserving readable content and clear hierarchy.
3. **Consistent, not repetitive:** Share typography, spacing, borders, shadows, icon treatment, and interaction patterns across the hub; vary the motifs by section.
4. **Use space intentionally:** Fill large empty areas only when it improves context or visual balance. Preserve breathing room and avoid unnecessary decoration.
5. **Responsive by design:** Keep cards usable on touch screens, make horizontal browsing obvious, and prevent floating elements from obscuring content.

## 7. Recommended implementation order

1. Establish shared layout, spacing, typography, borders, shadows, and interaction rules.
2. Refine the homepage hero and featured activity.
3. Improve the weekly selector and subject-card carousel.
4. Redesign the queue and floating dock for mobile usability.
5. Apply the same component system to the other hub sections.

## Design goal

**A personal digital arcade and collection of interactive spaces.** Preserve the current homepage structure, add expressive layered details, and make every section feel like a distinct device or environment within one cohesive hub.
