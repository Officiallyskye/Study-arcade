import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Link2,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { LessonConnectedNote, LessonRelationKind } from '@/src/lib/lesson-note';
import {
  SubjectColorPreset,
  VaultSearchCandidate,
  getSubjectColorPalette,
  normalizeSubjectColor,
} from '@/src/lib/subject-note';
import { SubjectItemIcon } from './SubjectItemIcon';

interface LessonCartridgeShelfProps {
  notes: LessonConnectedNote[];
  /** Accent shell color inherited from parent subject for cohesive styling. */
  accentColor: SubjectColorPreset;
  onOpenNote?: (path: string, newLeaf?: boolean) => void;
  onSearchVaultNotes?: (query: string) => VaultSearchCandidate[];
  onLinkRelatedNote?: (candidate: VaultSearchCandidate) => void | Promise<void>;
  onUnlinkRelatedNote?: (note: LessonConnectedNote) => void | Promise<void>;
  onResolveAssetUrl?: (raw: string) => string | undefined;
}

const RELATION_META: Record<
  LessonRelationKind,
  { label: string; color: SubjectColorPreset; Icon: React.ComponentType<{ className?: string }> }
> = {
  related: { label: 'LINKED', color: 'teal', Icon: Link2 },
  outlink: { label: 'OUTLINK', color: 'violet', Icon: ArrowUpRight },
  backlink: { label: 'BACKLINK', color: 'amber', Icon: ArrowDownLeft },
};

export const LessonCartridgeShelf: React.FC<LessonCartridgeShelfProps> = ({
  notes,
  accentColor,
  onOpenNote,
  onSearchVaultNotes,
  onLinkRelatedNote,
  onUnlinkRelatedNote,
  onResolveAssetUrl,
}) => {
  const shelfRef = useRef<HTMLDivElement | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [query, setQuery] = useState('');

  const candidates = useMemo(() => {
    if (!pickerOpen || !onSearchVaultNotes) return [];
    const existing = new Set(notes.map((n) => n.path.toLowerCase()));
    return onSearchVaultNotes(query).filter((c) => !existing.has(c.path.toLowerCase()));
  }, [pickerOpen, onSearchVaultNotes, query, notes]);

  const scrollShelf = (delta: number) => {
    shelfRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  return (
    <div className="pa-card-frame mt-2.5 rounded-[18px] bg-[#1E2228] px-3 py-3 text-[#F3EFE6]">
      {/* Header strip */}
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="pa-diag-stripe h-2.5 w-4 shrink-0 text-white/30" aria-hidden="true" />
          <span className="font-pixel text-[8px] font-bold tracking-wider text-white/75 truncate">
            LINKED
          </span>
          <span className="inline-flex h-4 min-w-[18px] items-center justify-center rounded bg-white/12 px-1 font-pixel text-[7.5px] font-bold text-white/85 tabular-nums">
            {notes.length}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {notes.length > 2 && (
            <>
              <button
                type="button"
                onClick={() => scrollShelf(-210)}
                aria-label="Scroll cartridges left"
                className="flex h-6 w-6 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-white/80 hover:bg-white/20 cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => scrollShelf(210)}
                aria-label="Scroll cartridges right"
                className="flex h-6 w-6 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-white/80 hover:bg-white/20 cursor-pointer"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </>
          )}
          {onSearchVaultNotes && onLinkRelatedNote && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setPickerOpen(true);
              }}
              className="inline-flex h-6 items-center gap-1 rounded-lg border border-white/25 bg-white/12 px-2 font-pixel text-[7.5px] font-bold text-white hover:bg-white/22 active:translate-y-0.5 cursor-pointer"
            >
              <Plus className="h-3 w-3 shrink-0" />
              <span>LINK NOTE</span>
            </button>
          )}
        </div>
      </div>

      {/* Horizontal recessed cartridge slot */}
      {notes.length === 0 ? (
        <div className="flex min-h-[92px] flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-white/15 bg-black/25 px-4 py-4 text-center">
          <span className="font-pixel text-[8px] text-white/55">
            NO CONNECTED NOTES YET
          </span>
          <span className="text-[11px] text-white/40 max-w-xs">
            Link a note with [[wikilinks]] in this lesson, reference it from another note, or tap + LINK NOTE.
          </span>
        </div>
      ) : (
        <div
          ref={shelfRef}
          className="no-scrollbar pa-scroll-shelf flex flex-nowrap items-stretch gap-3 overflow-x-auto snap-x snap-mandatory pb-1 pt-1.5"
        >
          {notes.map((note) => {
            const rel = RELATION_META[note.relation];
            const RelIcon = rel.Icon;
            const cartColor = normalizeSubjectColor(
              note.color,
              note.relation === 'related' ? accentColor : rel.color,
            );
            const pal = getSubjectColorPalette(cartColor);

            return (
              <div
                key={`${note.relation}:${note.path}`}
                className="group relative w-[148px] shrink-0 snap-start"
              >
                {note.removable && onUnlinkRelatedNote && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void onUnlinkRelatedNote(note);
                    }}
                    aria-label={`Unlink ${note.title}`}
                    title="Unlink from related (keeps note)"
                    className="absolute -top-1.5 -right-1.5 z-20 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#0E1013] bg-[#E2693B] text-white opacity-0 shadow-[0_1px_0_0_#0E1013] transition-opacity group-hover:opacity-100 focus-visible:opacity-100 cursor-pointer"
                  >
                    <X className="h-2.5 w-2.5" strokeWidth={3} />
                  </button>
                )}

                <button
                  type="button"
                  onClick={(e) => onOpenNote?.(note.path, e.metaKey || e.ctrlKey)}
                  className="pa-cart-pop relative flex h-[126px] w-full flex-col justify-between overflow-hidden rounded-t-[12px] rounded-b-[7px] border-[2px] border-[#0E1013] p-1.5 text-left shadow-[0_4px_0_0_#0E1013] cursor-pointer"
                  style={{ backgroundColor: pal.swatch }}
                >
                  {/* Molded cartridge top grip */}
                  <div className="mb-1 flex items-center gap-1 rounded bg-black/22 px-1.5 py-0.5">
                    <span className="h-[3px] flex-1 rounded-full bg-white/30" />
                    <span className="h-[3px] w-3 rounded-full bg-white/40" />
                  </div>

                  {/* Inner warm paper label sticker */}
                  <div className="flex min-h-0 flex-1 flex-col justify-between rounded-[6px] border-[1.5px] border-[#0E1013]/85 bg-[#FFFCF0] px-2 py-1.5 text-[#231F1C]">
                    <div className="flex items-start justify-between gap-1">
                      <span
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#231F1C]/20"
                        style={{
                          backgroundColor: pal.softBg,
                          color: note.iconColor || pal.softText,
                        }}
                      >
                        <SubjectItemIcon
                          name={note.icon || 'file-text'}
                          className="h-4 w-4"
                          strokeWidth={2.2}
                          resolveAssetUrl={onResolveAssetUrl}
                        />
                      </span>
                      <span className="inline-flex items-center gap-0.5 rounded px-1 py-0.5 font-pixel text-[6.5px] font-bold leading-none bg-[#231F1C]/8 text-[#5C5349]">
                        <RelIcon className="h-2.5 w-2.5 shrink-0" />
                        <span>{rel.label}</span>
                      </span>
                    </div>

                    <div className="min-w-0 pt-1">
                      <span className="block truncate font-display text-[11.5px] font-bold leading-tight text-[#231F1C]">
                        {note.title}
                      </span>
                      <span className="block truncate text-[9px] text-[#7A7065]">
                        {note.exists ? note.lastEditedLabel || 'Vault note' : 'Uncreated link'}
                      </span>
                    </div>
                  </div>

                  {/* Subtle gold pin notch strip */}
                  <div className="mt-1 flex items-center justify-center gap-0.5 opacity-60" aria-hidden="true">
                    <span className="h-[3px] w-2 rounded-xs bg-[#F3D24F]" />
                    <span className="h-[3px] w-2 rounded-xs bg-[#F3D24F]" />
                    <span className="h-[3px] w-2 rounded-xs bg-[#F3D24F]" />
                    <span className="h-[3px] w-2 rounded-xs bg-[#F3D24F]" />
                  </div>
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Link existing vault note modal */}
      {pickerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Link connected note"
          onClick={() => setPickerOpen(false)}
        >
          <div
            className="pa-pop-in w-full max-w-md rounded-[20px] border-[3px] border-outline bg-background p-4 text-foreground shadow-[0_6px_0_0_var(--shadow-ink)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="font-pixel text-[8px] text-muted-foreground">
                  RELATED CARTRIDGE
                </span>
                <h3 className="font-display text-base font-bold text-foreground">
                  Link note to this lesson
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                aria-label="Close note linker"
                className="flex h-8 w-8 items-center justify-center rounded-xl border-2 border-outline bg-paper text-foreground cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 flex items-center gap-2 rounded-xl border-2 border-line bg-paper px-3 py-2">
              <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search vault notes..."
                className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
              />
            </div>

            <div className="mt-2.5 max-h-60 overflow-y-auto space-y-1">
              {candidates.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  No matching notes found.
                </p>
              ) : (
                candidates.map((cand) => (
                  <button
                    key={cand.path}
                    type="button"
                    onClick={() => {
                      void onLinkRelatedNote?.(cand);
                      setPickerOpen(false);
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded-xl border border-transparent px-3 py-2 text-left hover:border-line hover:bg-paper cursor-pointer"
                  >
                    <div className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-foreground">
                        {cand.basename}
                      </span>
                      <span className="block truncate text-[11px] text-muted-foreground">
                        {cand.folderLabel}
                      </span>
                    </div>
                    <Plus className="h-4 w-4 shrink-0 text-muted-foreground" />
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
