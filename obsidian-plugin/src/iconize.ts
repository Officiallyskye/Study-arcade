import { App, TFile } from 'obsidian';
import {
  ResolvedVaultIcon,
  formatEmojiIconValue,
  isEmojiIconValue,
  isImageOrSvgIconValue,
  isRawEmojiString,
  normalizeIconTokenToSlug,
  svgMarkupToSafeDataUrl,
} from '@/src/lib/icon-resolver';

interface IconizeRule {
  rule?: string;
  icon?: string;
  color?: string;
  for?: 'everything' | 'files' | 'folders' | string;
  order?: number;
  useFilePath?: boolean;
}

interface IconizeRuntimePlugin {
  data?: Record<string, unknown>;
  settings?: {
    iconPacksPath?: string;
    rules?: IconizeRule[];
  };
  api?: {
    getIconFromPath?: (path: string) => string | { iconName?: string; name?: string; svgElement?: string } | null;
    getIconByName?: (name: string) => { svgElement?: string; svg?: string; content?: string } | string | null;
  };
  getData?: () => Record<string, unknown>;
}

interface ParsedIconizeEntry {
  iconName: string;
  color?: string;
}

export interface VaultIconResolver {
  hasIconize: boolean;
  hasNotebookNavigator: boolean;
  /** Resolves the best displayable icon for a vault note or folder path. */
  resolveForPath: (
    path: string,
    opts?: {
      frontmatterIcon?: unknown;
      isFolder?: boolean;
      allowParentFolderFallback?: boolean;
      fallback?: string;
    },
  ) => ResolvedVaultIcon;
  /** Synchronously resolve raw token (e.g. `LiStethoscope`, emoji, custom pack SVG). */
  resolveToken: (
    raw: unknown,
    source: ResolvedVaultIcon['source'],
    color?: string,
  ) => ResolvedVaultIcon | null;
}

function parseEntry(raw: unknown): ParsedIconizeEntry | null {
  if (typeof raw === 'string' && raw.trim()) {
    return { iconName: raw.trim() };
  }
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const rec = raw as Record<string, unknown>;
    const iconName =
      typeof rec.iconName === 'string'
        ? rec.iconName.trim()
        : typeof rec.icon === 'string'
          ? rec.icon.trim()
          : '';
    if (!iconName) return null;
    const color =
      typeof rec.iconColor === 'string' && rec.iconColor.trim()
        ? rec.iconColor.trim()
        : typeof rec.color === 'string' && rec.color.trim()
          ? rec.color.trim()
          : undefined;
    return { iconName, color };
  }
  return null;
}

function tryRuleMatch(
  rules: IconizeRule[],
  targetPath: string,
  isFolder: boolean,
): ParsedIconizeEntry | null {
  if (!rules.length) return null;
  const basename = targetPath.split('/').pop() ?? targetPath;
  const basenameNoExt = isFolder ? basename : basename.replace(/\.md$/i, '');

  for (const r of rules) {
    if (!r.rule || !r.icon) continue;
    if (r.for === 'files' && isFolder) continue;
    if (r.for === 'folders' && !isFolder) continue;

    const hay = r.useFilePath ? targetPath : basenameNoExt;
    let matched = false;
    try {
      const rx = new RegExp(r.rule);
      matched = rx.test(hay) || (!r.useFilePath && rx.test(basename));
    } catch {
      matched = hay.toLowerCase().includes(r.rule.toLowerCase());
    }
    if (matched) {
      return {
        iconName: r.icon.trim(),
        color: typeof r.color === 'string' && r.color.trim() ? r.color.trim() : undefined,
      };
    }
  }
  return null;
}

async function readJsonSafe(
  app: App,
  relPath: string,
): Promise<Record<string, unknown> | null> {
  try {
    if (!(await app.vault.adapter.exists(relPath))) return null;
    const raw = await app.vault.adapter.read(relPath);
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/**
 * Safely reads an SVG string from Iconize's runtime API (if exposed) without
 * mutating any internal Iconize state or files.
 */
function lookupIconizeRuntimeSvg(
  plugin: IconizeRuntimePlugin | undefined,
  iconName: string,
  color?: string,
): string | null {
  if (!plugin?.api?.getIconByName) return null;
  try {
    const res = plugin.api.getIconByName(iconName);
    if (!res) return null;
    const svg =
      typeof res === 'string'
        ? res
        : typeof res.svgElement === 'string'
          ? res.svgElement
          : typeof res.svg === 'string'
            ? res.svg
            : typeof res.content === 'string'
              ? res.content
              : null;
    if (svg && svg.trim().startsWith('<svg')) {
      return svgMarkupToSafeDataUrl(svg, color);
    }
  } catch {
    // Gracefully fall back if installed Iconize version has a different signature
  }
  return null;
}

/**
 * Synchronous lightweight snapshot builder reading Iconize's live in-memory
 * `data` object (instant, zero disk I/O inside React renders/codeblocks).
 */
export function createSyncIconResolver(
  app: App,
  opts?: {
    readIconize?: boolean;
    readNotebookNavigator?: boolean;
    iconizeDataOverride?: Record<string, unknown> | null;
    nnDataOverride?: Record<string, unknown> | null;
  },
): VaultIconResolver {
  const readIconize = opts?.readIconize !== false;
  const readNN = opts?.readNotebookNavigator !== false;

  const pluginsMap = (
    app as unknown as {
      plugins?: { plugins?: Record<string, unknown> };
    }
  ).plugins?.plugins;

  const iconizePlugin = pluginsMap?.['obsidian-icon-folder'] as
    | IconizeRuntimePlugin
    | undefined;
  const hasIconize = Boolean(iconizePlugin || opts?.iconizeDataOverride);
  const hasNotebookNavigator = Boolean(
    pluginsMap?.['notebook-navigator'] || opts?.nnDataOverride,
  );

  const rawIconizeData: Record<string, unknown> = readIconize
    ? opts?.iconizeDataOverride ??
      iconizePlugin?.data ??
      (typeof iconizePlugin?.getData === 'function' ? iconizePlugin.getData() : null) ??
      {}
    : {};

  const settingsBlock =
    rawIconizeData.settings && typeof rawIconizeData.settings === 'object'
      ? (rawIconizeData.settings as { rules?: IconizeRule[]; iconPacksPath?: string })
      : iconizePlugin?.settings;

  const sortedRules: IconizeRule[] = Array.isArray(settingsBlock?.rules)
    ? [...settingsBlock.rules].sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
    : [];

  const nnData = readNN ? opts?.nnDataOverride ?? null : null;
  const nnFileIcons = (nnData?.fileIcons as Record<string, string> | undefined) ?? {};
  const nnFolderIcons = (nnData?.folderIcons as Record<string, string> | undefined) ?? {};

  const resolveToken = (
    raw: unknown,
    source: ResolvedVaultIcon['source'],
    color?: string,
  ): ResolvedVaultIcon | null => {
    if (typeof raw !== 'string') return null;
    const trimmed = raw.trim();
    if (!trimmed) return null;

    if (isEmojiIconValue(trimmed)) {
      return { value: trimmed, color, source, raw: trimmed };
    }
    if (isRawEmojiString(trimmed)) {
      return { value: formatEmojiIconValue(trimmed), color, source, raw: trimmed };
    }
    if (isImageOrSvgIconValue(trimmed)) {
      const clean = trimmed.replace(/^\[\[|\]\]$/g, '').split('|')[0].trim();
      const direct = app.vault.getAbstractFileByPath(clean);
      if (direct instanceof TFile) {
        return {
          value: app.vault.getResourcePath(direct),
          color,
          source,
          raw: trimmed,
        };
      }
      return { value: trimmed, color, source, raw: trimmed };
    }

    // 1. Try known Lucide slug match (crisp, theme-aware currentColor strokes!)
    const slug = normalizeIconTokenToSlug(trimmed);
    if (slug) {
      return { value: slug, color, source, raw: trimmed };
    }

    // 2. For custom Iconize packs / non-Lucide icons, safely probe Iconize's runtime SVG cache
    if (source === 'iconize') {
      const svgUrl = lookupIconizeRuntimeSvg(iconizePlugin, trimmed, color);
      if (svgUrl) {
        return { value: svgUrl, color, source, raw: trimmed };
      }
    }

    return null;
  };

  const lookupIconizePath = (targetPath: string): ParsedIconizeEntry | null => {
    if (!readIconize || !targetPath) return null;
    const direct = rawIconizeData[targetPath];
    if (direct && targetPath !== 'settings') {
      const parsed = parseEntry(direct);
      if (parsed) return parsed;
    }
    // Check path without leading slash
    const clean = targetPath.replace(/^\/+/, '');
    if (clean !== targetPath && rawIconizeData[clean]) {
      const parsed = parseEntry(rawIconizeData[clean]);
      if (parsed) return parsed;
    }
    // Optional read-only runtime API probe
    if (iconizePlugin?.api?.getIconFromPath) {
      try {
        const apiRes = iconizePlugin.api.getIconFromPath(clean);
        if (typeof apiRes === 'string' && apiRes.trim()) {
          return { iconName: apiRes.trim() };
        }
        if (apiRes && typeof apiRes === 'object') {
          const name = apiRes.iconName ?? apiRes.name;
          if (typeof name === 'string' && name.trim()) {
            return { iconName: name.trim() };
          }
        }
      } catch {
        // Ignore incompatible signature
      }
    }
    return null;
  };

  const resolveForPath: VaultIconResolver['resolveForPath'] = (path, rOpts) => {
    const fallback = rOpts?.fallback ?? 'book-open';
    const isFolder = Boolean(rOpts?.isFolder);
    const allowParent = rOpts?.allowParentFolderFallback ?? true;
    const cleanPath = path.trim().replace(/^\/+/, '');
    const parentFolder = cleanPath.includes('/')
      ? cleanPath.slice(0, cleanPath.lastIndexOf('/'))
      : '';

    // 1. Direct Iconize assignment on the file/folder (centralized source of truth!)
    if (readIconize && cleanPath) {
      const entry = lookupIconizePath(cleanPath);
      if (entry) {
        const hit = resolveToken(entry.iconName, 'iconize', entry.color);
        if (hit) return hit;
      }

      // 2. Iconize custom rules matching this path/basename
      const ruleHit = tryRuleMatch(sortedRules, cleanPath, isFolder);
      if (ruleHit) {
        const hit = resolveToken(ruleHit.iconName, 'iconize', ruleHit.color);
        if (hit) return hit;
      }
    }

    // 3. Explicit YAML frontmatter `icon`
    if (rOpts?.frontmatterIcon) {
      const hit = resolveToken(rOpts.frontmatterIcon, 'frontmatter');
      if (hit) return hit;
    }

    // 4. Notebook Navigator file/folder icon
    if (readNN && cleanPath) {
      const nnRaw = nnFileIcons[cleanPath] ?? (allowParent && parentFolder ? nnFolderIcons[parentFolder] : undefined);
      if (nnRaw) {
        const hit = resolveToken(nnRaw, 'notebook-navigator');
        if (hit) return hit;
      }
    }

    // 5. Optional Iconize parent folder fallback
    if (readIconize && allowParent && parentFolder) {
      const folderEntry = lookupIconizePath(parentFolder);
      if (folderEntry) {
        const hit = resolveToken(folderEntry.iconName, 'iconize', folderEntry.color);
        if (hit) return hit;
      }
    }

    return { value: fallback, source: 'fallback' };
  };

  return {
    hasIconize,
    hasNotebookNavigator,
    resolveForPath,
    resolveToken,
  };
}

/**
 * Async loader used by `indexVault` (and optional host preload) so Iconize `data.json`
 * is still read even if Iconize hasn't finished populating `plugin.data` yet.
 */
export async function loadVaultIconResolver(
  app: App,
  opts?: { readIconize?: boolean; readNotebookNavigator?: boolean },
): Promise<VaultIconResolver> {
  const readIconize = opts?.readIconize !== false;
  const readNN = opts?.readNotebookNavigator !== false;

  const pluginsMap = (
    app as unknown as {
      plugins?: { plugins?: Record<string, unknown> };
    }
  ).plugins?.plugins;
  const liveIconize = (
    pluginsMap?.['obsidian-icon-folder'] as IconizeRuntimePlugin | undefined
  )?.data;

  const [iconizeData, nnData] = await Promise.all([
    readIconize
      ? liveIconize && Object.keys(liveIconize).length > 0
        ? Promise.resolve(liveIconize)
        : readJsonSafe(app, `${app.vault.configDir}/plugins/obsidian-icon-folder/data.json`)
      : Promise.resolve(null),
    readNN
      ? readJsonSafe(app, `${app.vault.configDir}/plugins/notebook-navigator/data.json`)
      : Promise.resolve(null),
  ]);

  return createSyncIconResolver(app, {
    readIconize,
    readNotebookNavigator: readNN,
    iconizeDataOverride: iconizeData,
    nnDataOverride: nnData,
  });
}
