import type { DeckIconName } from './arcade';

const EMOJI_PREFIX = 'emoji:';

export interface ResolvedVaultIcon {
  /** Normalized renderable value: Lucide slug, `emoji:...`, `data:image/...`, or vault image path. */
  value: string;
  /** Optional custom tint assigned in Iconize (e.g. hex color). */
  color?: string;
  /** Where the icon came from. */
  source: 'iconize' | 'frontmatter' | 'notebook-navigator' | 'fallback';
  /** Original raw token from Iconize/frontmatter if present. */
  raw?: string;
}

export const KNOWN_LUCIDE_SLUGS = [
  'book-open',
  'book-marked',
  'notebook-pen',
  'file-text',
  'microscope',
  'dna',
  'flask-conical',
  'heart-pulse',
  'brain',
  'stethoscope',
  'syringe',
  'pill',
  'leaf',
  'atom',
  'calculator',
  'box',
  'clipboard-list',
  'layers',
  'graduation-cap',
  'file-code',
  'folder-open',
  'zap',
  'flame',
  'star',
  'target',
  'shield',
  'cpu',
  'compass',
  'award',
  'sparkles',
  'lightbulb',
  'globe',
  'music',
  'pen-tool',
  'calendar',
  'check-circle',
  'clapperboard',
  'gamepad-2',
  'banknote',
  'home',
  'link-2',
] as const;

export type KnownLucideSlug = (typeof KNOWN_LUCIDE_SLUGS)[number];

const KNOWN_SET = new Set<string>(KNOWN_LUCIDE_SLUGS);

const DECK_ICON_SET = new Set<DeckIconName>([
  'stethoscope',
  'flask-conical',
  'box',
  'brain',
  'atom',
  'dna',
  'calculator',
  'heart-pulse',
  'microscope',
  'book-open',
]);

/** True if the raw string is a standalone Unicode emoji / pictograph token (e.g. from Iconize). */
export function isRawEmojiString(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 16) return false;
  if (/^[a-zA-Z0-9_\-./:[\]|]+$/.test(trimmed)) return false;
  return /\p{Extended_Pictographic}/u.test(trimmed);
}

export function isEmojiIconValue(val?: string | null): boolean {
  return typeof val === 'string' && val.startsWith(EMOJI_PREFIX) && val.length > EMOJI_PREFIX.length;
}

export function extractEmojiIcon(val: string): string {
  return val.slice(EMOJI_PREFIX.length);
}

export function formatEmojiIconValue(emoji: string): string {
  return `${EMOJI_PREFIX}${emoji.trim()}`;
}

export function isImageOrSvgIconValue(val?: string | null): boolean {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  if (/^(data:image\/|https?:\/\/|app:\/\/|capacitor:\/\/|\/assets\/)/i.test(trimmed)) {
    return true;
  }
  const clean = trimmed.replace(/^\[\[|\]\]$/g, '').split('|')[0].trim();
  if (clean.includes('/')) return true;
  return /\.(png|jpe?g|svg|webp|gif|avif|ico|bmp)$/i.test(clean);
}

/**
 * Normalizes an Iconize / Notebook Navigator / frontmatter icon identifier
 * (e.g. `LiStethoscope`, `lucide-flask-conical`, `FasBrain`, `RiBookOpenLine`, `ph:dna`)
 * into a known Lucide kebab-case slug, or returns `null` when unrecognized.
 */
export function normalizeIconTokenToSlug(raw: unknown): KnownLucideSlug | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (isRawEmojiString(trimmed) || isEmojiIconValue(trimmed) || isImageOrSvgIconValue(trimmed)) {
    return null;
  }

  // Handle `provider:icon-name` syntax (e.g. `lucide:book-open`, `ph:brain`)
  let body = trimmed.includes(':') ? trimmed.split(':').slice(1).join(':') : trimmed;

  // Handle Iconize camelCase pack prefixes (e.g. `LiBookOpen`, `FasFlask`, `FarFileAlt`, `IbAtom`, `RiHeartPulseLine`, `TiHome`, `OcBook`, `SiReact`)
  if (/^(Fas|Far|Fab|Tab|Luc|Mdi|Ph|Li|Ib|Ri|Ti|Oc|Si|Bi|Fi|Hi|Io|Ra|Mi)[A-Z]/.test(body)) {
    body = body.replace(/^(Fas|Far|Fab|Tab|Luc|Mdi|Ph|Li|Ib|Ri|Ti|Oc|Si|Bi|Fi|Hi|Io|Ra|Mi)(?=[A-Z])/, '');
  }

  // Convert PascalCase/camelCase to kebab-case
  let kebab = body
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1-$2')
    .replace(/[_\s]+/g, '-')
    .toLowerCase();

  // Strip explicit dash prefixes & common Remix/Phosphor suffixes
  kebab = kebab
    .replace(/^(li|lucide|ph|bi|fas|far|fab|fa|mi|mdi|si|ra|ri|ti|ib|tab|fi|hi|io)-/, '')
    .replace(/-(line|fill|filled|outline|regular|solid|bold|duotone|thin|light)$/, '');

  if (KNOWN_SET.has(kebab)) return kebab as KnownLucideSlug;

  // Smart semantic aliases for common Iconize / FontAwesome / Remix / Tabler icons
  if (kebab === 'book' || kebab === 'books' || kebab === 'reading') return 'book-open';
  if (kebab.includes('bookmark')) return 'book-marked';
  if (kebab.includes('notebook') || kebab.includes('journal') || kebab.includes('diary')) return 'notebook-pen';
  if (kebab === 'file' || kebab === 'file-alt' || kebab === 'note' || kebab === 'sticky-note' || kebab === 'document') return 'file-text';
  if (kebab.includes('flask') || kebab.includes('beaker') || kebab.includes('vial') || kebab.includes('chem')) return 'flask-conical';
  if (kebab.includes('scope') || kebab.includes('micro')) return 'microscope';
  if (kebab.includes('dna') || kebab.includes('gene') || kebab.includes('helix')) return 'dna';
  if (kebab.includes('steth') || kebab.includes('nurs') || kebab.includes('med')) return 'stethoscope';
  if (kebab.includes('heart') || kebab.includes('pulse') || kebab.includes('activity') || kebab.includes('cardio')) return 'heart-pulse';
  if (kebab.includes('brain') || kebab.includes('psych') || kebab.includes('mind')) return 'brain';
  if (kebab.includes('syring') || kebab.includes('inject') || kebab.includes('vaccine')) return 'syringe';
  if (kebab.includes('pill') || kebab.includes('capsule') || kebab.includes('drug') || kebab.includes('pharm') || kebab.includes('tablet')) return 'pill';
  if (kebab.includes('leaf') || kebab.includes('plant') || kebab.includes('eco') || kebab.includes('bio') || kebab.includes('sprout')) return 'leaf';
  if (kebab.includes('atom') || kebab.includes('phys') || kebab.includes('nuclear')) return 'atom';
  if (kebab.includes('calc') || kebab.includes('math')) return 'calculator';
  if (kebab.includes('clip') || kebab.includes('checklist') || kebab.includes('list-check') || kebab.includes('tasks')) return 'clipboard-list';
  if (kebab.includes('layer') || kebab.includes('stack') || kebab.includes('slide')) return 'layers';
  if (kebab.includes('grad') || kebab.includes('school') || kebab.includes('cap') || kebab.includes('exam') || kebab.includes('quiz')) return 'graduation-cap';
  if (kebab.includes('code') || kebab.includes('terminal') || kebab.includes('brackets')) return 'file-code';
  if (kebab.includes('folder') || kebab.includes('dir') || kebab.includes('archive')) return 'folder-open';
  if (kebab.includes('zap') || kebab.includes('bolt') || kebab.includes('flash') || kebab.includes('lightning')) return 'zap';
  if (kebab.includes('flame') || kebab.includes('fire')) return 'flame';
  if (kebab.includes('star')) return 'star';
  if (kebab.includes('target') || kebab.includes('crosshair') || kebab.includes('bullseye')) return 'target';
  if (kebab.includes('shield') || kebab.includes('guard')) return 'shield';
  if (kebab.includes('cpu') || kebab.includes('chip') || kebab.includes('memory')) return 'cpu';
  if (kebab.includes('compass') || kebab.includes('map') || kebab.includes('nav')) return 'compass';
  if (kebab.includes('award') || kebab.includes('medal') || kebab.includes('trophy')) return 'award';
  if (kebab.includes('sparkle') || kebab.includes('magic') || kebab.includes('wand')) return 'sparkles';
  if (kebab.includes('bulb') || kebab.includes('idea')) return 'lightbulb';
  if (kebab.includes('globe') || kebab.includes('earth') || kebab.includes('world')) return 'globe';
  if (kebab.includes('music') || kebab.includes('audio') || kebab.includes('headphone')) return 'music';
  if (kebab.includes('pen') || kebab.includes('pencil') || kebab.includes('edit') || kebab.includes('brush')) return 'pen-tool';
  if (kebab.includes('calendar') || kebab.includes('date')) return 'calendar';
  if (kebab.includes('check') || kebab.includes('todo') || kebab.includes('done')) return 'check-circle';
  if (kebab.includes('film') || kebab.includes('movie') || kebab.includes('clapper') || kebab.includes('video')) return 'clapperboard';
  if (kebab.includes('game') || kebab.includes('controller') || kebab.includes('joystick')) return 'gamepad-2';
  if (kebab.includes('bank') || kebab.includes('wallet') || kebab.includes('money') || kebab.includes('dollar') || kebab.includes('coin')) return 'banknote';
  if (kebab.includes('home') || kebab.includes('house')) return 'home';
  if (kebab.includes('link') || kebab.includes('chain')) return 'link-2';
  if (kebab.includes('box') || kebab.includes('cube') || kebab.includes('package')) return 'box';

  return null;
}

/**
 * Safely encodes an SVG string from an Obsidian Iconize icon pack into a data URL,
 * stripping any `<script>` tags or inline event handlers.
 */
export function svgMarkupToSafeDataUrl(svg: string, color?: string): string | null {
  const trimmed = svg.trim();
  if (!trimmed.startsWith('<svg')) return null;
  let safe = trimmed
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(['"])[\s\S]*?\1/gi, '')
    .replace(/javascript:/gi, '');
  if (!/\bxmlns=/.test(safe)) {
    safe = safe.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  if (color && /^#[0-9a-fA-F]{3,8}$|^rgb/.test(color.trim())) {
    safe = safe.replace(/currentColor/g, color.trim());
  }
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(safe)}`;
}

/** Coerces a slug or raw icon value to a legacy `DeckIconName` fallback when needed. */
export function toDeckIconName(raw: unknown, fallback: DeckIconName = 'book-open'): DeckIconName {
  if (typeof raw === 'string' && DECK_ICON_SET.has(raw as DeckIconName)) {
    return raw as DeckIconName;
  }
  const slug = normalizeIconTokenToSlug(raw);
  if (slug && DECK_ICON_SET.has(slug as DeckIconName)) {
    return slug as DeckIconName;
  }
  return fallback;
}
