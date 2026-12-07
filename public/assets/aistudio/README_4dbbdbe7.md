# Pocket Quest Study Hub

"Im satisfied, now how can we start building this into an actual html, css, etc etc"

The design is the Pocket Arcade home screen (Obsidian Hub homepage), drawn for phone and tablet. The user asked for it to be "more dynamic, cohesive, and better aligned with my vision", focusing on "layout, composition, spacing, visual hierarchy, structure, and interactions". It's touch-first and should feel gamey.

## Locked
- **Design system:** follow the attached Pocket-Arcade-Design-System.md for tokens. Ground #FFFCF0, paper tiles #F4F0E6, line #E7E1D2, ink #231F1C, muted #6B665F. Primary terracotta #C9582E / deep #A63E1A / soft #FBD9C9. Teal #2A9D9A / #17706E / #D3EEEC. Violet #6B5BD6 / #4B3FB0 / #E3E0FA. Green #4F9A63 / #2F6B41 / #DCEFE0. Fredoka headings on both devices, tiny pixel/mono uppercase labels (Silkscreen), smooth line icons (not pixel-grid icons). Body text ≥13px, tap targets ≥44px, no hover-dependent features.
- **Direction "Badge as device"** (user: "i really like this approach"). The hero is a terracotta player-ID badge object: clip tab, notched top-left corner, barcode, "PLAYER 01 · MON DEC 7" label, checker strip on the bottom edge, and a hang tag "0d STREAK" dangling off the clip, breaking the frame. Depth comes from nesting (bezel → recessed inset → rows), not shadows.
- **Hero contents:** the original smiling teal avatar squircle with halftone dots, "Good morning", and the subline "1 overdue · 66 to review".
- **Gear icon in the hero** opens a settings sheet (user: "Add a gear icon in the hero that can be tapped to open some settings").
- **Swipeable two-page recessed white inset screen** inside the badge, with pager dots (user: "can it be swipeable so that the other part shows the upcoming quiz"). Page 1 is "DO THIS NOW" (Medical terms, Overdue · Nov 30, #bio270, Start). Page 2 is "UPCOMING QUIZ" (BIO 270 · Nucleic Acid, Fri Dec 11, Review deck).
- **Week rail:** M–S day pips with today highlighted and "WEEK 0/7". It runs horizontally along the bottom of the badge on phone and vertically on the right rail on tablet. The tablet badge is landscape: avatar/greeting rail on the left, inset in the centre, week rail on the right.
- **Decks as trading cards:** subject notes are decks shown as trading cards, each with its own editable icon (user: "make them look like trading cards each with their own icon that is editable"). Each card has a corner number top-left, mirrored bottom-right, that shows **lessons left** with a small word "left" (user: "make the numbers as the lessons left instead, so add a small left word to it"). Cards also have subject-hue diagonal bands with halftone gradient, a centre white icon window and sparkle diamonds. Values: BIO 270 9 left (teal, stethoscope), CHEM 216 12 left (green, flask), MTH 101 10 left (terracotta, cube), PSY 110 8 left (violet, brain). Phone: a horizontal snapping carousel of slightly fanned cards. Tablet: a fanned hand of four overlapping cards.
- **Halftone gradients on some shapes** (user: "Add some halftone gradient to some shapes"). Use them on shapes only (hero corner, card bands, avatar), never behind text.
- **Body below the hero:** a Continue card ("Nucleic Acid · Lesson 3", stepped segmented bar 2/5) and a Queue with the segmented control "Focus 1 | Review 66 | Recent", time chips Now/Today/Overdue/Soon/Later and a task row "Medical terms". On tablet these sit on an aligned 5+3 grid (Queue wide, Continue narrow).
- **Launcher:** the home page stays a launcher (user: "Keep it a launcher. Ill be making other parts as a different screen."). A floating bottom dock shows six hub apps: Nursing, Tasks, Movies, Games, Budget, Projects. Do not build those other screens.
- **No tamagotchi or pet mechanics** (user: "Remove the tamagotchi aspect... I don't like it"). No pet, needs meters, levels or pet moods.
- **Interaction feel:** pressed tiles and buttons sink slightly (key-cap press). Progress moves in steps (stepped bars). Objects move with a spring (the inset swipe, the hang tag).

## Open
- Architecture and local data persistence for tasks, decks, the queue and the week.
- What the settings sheet holds.
- The icon-editing flow for deck cards.
- Empty states, the swipe/drag details, and accessibility.
- Responsive layouts between the phone and tablet sizes.
- Fixing any craft flaws in the mockups.
- Extra gamey features (player rank/XP, quiz as a boss fight, foil cards for finished decks, achievement stickers, daily quests) were suggested but not chosen. Do not build them.

Build a real working app, not a clickable prototype; the screen and kit files show layout, content and look and are never code to copy.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/f1c6b0fb-4c0f-4655-babe-1ccbf2537eec).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
