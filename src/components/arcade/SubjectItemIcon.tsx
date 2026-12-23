import React, { useMemo, useRef, useState } from 'react';
import {
  Atom,
  Award,
  Banknote,
  BookMarked,
  BookOpen,
  Box,
  Brain,
  Calculator,
  Calendar,
  CheckCircle2,
  Clapperboard,
  ClipboardList,
  Compass,
  Cpu,
  Dna,
  FileCode,
  FileText,
  Flame,
  FlaskConical,
  FolderOpen,
  Gamepad2,
  Globe,
  GraduationCap,
  HeartPulse,
  Home,
  Image as ImageIcon,
  Layers,
  Leaf,
  Lightbulb,
  Link2,
  Microscope,
  Music,
  NotebookPen,
  PenTool,
  Pill,
  Search,
  Shield,
  Sparkles,
  Star,
  Stethoscope,
  Syringe,
  Target,
  Upload,
  Zap,
} from 'lucide-react';
import {
  extractEmojiIcon,
  isEmojiIconValue,
  isImageOrSvgIconValue,
  isRawEmojiString,
  normalizeIconTokenToSlug,
} from '@/src/lib/icon-resolver';
import {
  SubjectItemIconId,
  SubjectLucideIconId,
  VaultImageCandidate,
  isCustomImageIcon,
} from '@/src/lib/subject-note';

export const ITEM_ICON_META: Array<{ id: SubjectLucideIconId; label: string }> = [
  { id: 'book-open', label: 'Book' },
  { id: 'microscope', label: 'Scope' },
  { id: 'dna', label: 'DNA' },
  { id: 'flask-conical', label: 'Flask' },
  { id: 'heart-pulse', label: 'Pulse' },
  { id: 'brain', label: 'Brain' },
  { id: 'stethoscope', label: 'Clinical' },
  { id: 'syringe', label: 'Lab' },
  { id: 'pill', label: 'Rx' },
  { id: 'leaf', label: 'Bio' },
  { id: 'clipboard-list', label: 'Sheet' },
  { id: 'layers', label: 'Slides' },
  { id: 'graduation-cap', label: 'Exam' },
  { id: 'file-code', label: 'Code' },
  { id: 'folder-open', label: 'Folder' },
  { id: 'zap', label: 'Spark' },
  { id: 'flame', label: 'Streak' },
  { id: 'star', label: 'Star' },
  { id: 'target', label: 'Focus' },
  { id: 'shield', label: 'Defense' },
  { id: 'cpu', label: 'System' },
  { id: 'compass', label: 'Guide' },
  { id: 'award', label: 'Medal' },
  { id: 'sparkles', label: 'Key' },
];

export const SubjectItemIcon: React.FC<{
  name?: SubjectItemIconId | string;
  resolveAssetUrl?: (raw: string) => string | undefined;
  className?: string;
  imageClassName?: string;
  strokeWidth?: number;
  alt?: string;
}> = ({
  name,
  resolveAssetUrl,
  className = 'h-5 w-5',
  imageClassName = 'h-full w-full object-cover',
  strokeWidth = 2.2,
  alt = '',
}) => {
  const [imgError, setImgError] = useState(false);

  if (typeof name === 'string') {
    if (isEmojiIconValue(name)) {
      return (
        <span
          className={`inline-flex items-center justify-center leading-none select-none ${className}`}
          style={{ fontSize: '1.15em' }}
          role={alt ? 'img' : undefined}
          aria-label={alt || undefined}
          aria-hidden={alt ? undefined : true}
        >
          {extractEmojiIcon(name)}
        </span>
      );
    }
    if (isRawEmojiString(name)) {
      return (
        <span
          className={`inline-flex items-center justify-center leading-none select-none ${className}`}
          style={{ fontSize: '1.15em' }}
          role={alt ? 'img' : undefined}
          aria-label={alt || undefined}
          aria-hidden={alt ? undefined : true}
        >
          {name.trim()}
        </span>
      );
    }
  }

  if (name && (isCustomImageIcon(name) || isImageOrSvgIconValue(name)) && !imgError) {
    const trimmed = name.trim();
    const resolved =
      resolveAssetUrl?.(trimmed) ??
      (/^(data:image\/|https?:\/\/|app:\/\/|capacitor:\/\/|\/assets\/)/i.test(trimmed)
        ? trimmed
        : undefined);
    if (resolved) {
      const isSvgData = resolved.startsWith('data:image/svg+xml');
      return (
        <img
          src={resolved}
          alt={alt}
          className={isSvgData ? `${className} object-contain` : imageClassName}
          draggable={false}
          onError={() => setImgError(true)}
        />
      );
    }
  }

  const slug =
    typeof name === 'string'
      ? normalizeIconTokenToSlug(name) ?? name
      : 'book-open';

  switch (slug) {
    case 'microscope':
      return <Microscope className={className} strokeWidth={strokeWidth} />;
    case 'dna':
      return <Dna className={className} strokeWidth={strokeWidth} />;
    case 'flask-conical':
      return <FlaskConical className={className} strokeWidth={strokeWidth} />;
    case 'heart-pulse':
      return <HeartPulse className={className} strokeWidth={strokeWidth} />;
    case 'brain':
      return <Brain className={className} strokeWidth={strokeWidth} />;
    case 'stethoscope':
      return <Stethoscope className={className} strokeWidth={strokeWidth} />;
    case 'syringe':
      return <Syringe className={className} strokeWidth={strokeWidth} />;
    case 'pill':
      return <Pill className={className} strokeWidth={strokeWidth} />;
    case 'leaf':
      return <Leaf className={className} strokeWidth={strokeWidth} />;
    case 'atom':
      return <Atom className={className} strokeWidth={strokeWidth} />;
    case 'calculator':
      return <Calculator className={className} strokeWidth={strokeWidth} />;
    case 'box':
      return <Box className={className} strokeWidth={strokeWidth} />;
    case 'book-marked':
      return <BookMarked className={className} strokeWidth={strokeWidth} />;
    case 'notebook-pen':
      return <NotebookPen className={className} strokeWidth={strokeWidth} />;
    case 'file-text':
      return <FileText className={className} strokeWidth={strokeWidth} />;
    case 'clipboard-list':
      return <ClipboardList className={className} strokeWidth={strokeWidth} />;
    case 'layers':
      return <Layers className={className} strokeWidth={strokeWidth} />;
    case 'graduation-cap':
      return <GraduationCap className={className} strokeWidth={strokeWidth} />;
    case 'file-code':
      return <FileCode className={className} strokeWidth={strokeWidth} />;
    case 'folder-open':
      return <FolderOpen className={className} strokeWidth={strokeWidth} />;
    case 'zap':
      return <Zap className={className} strokeWidth={strokeWidth} />;
    case 'flame':
      return <Flame className={className} strokeWidth={strokeWidth} />;
    case 'star':
      return <Star className={className} strokeWidth={strokeWidth} />;
    case 'target':
      return <Target className={className} strokeWidth={strokeWidth} />;
    case 'shield':
      return <Shield className={className} strokeWidth={strokeWidth} />;
    case 'cpu':
      return <Cpu className={className} strokeWidth={strokeWidth} />;
    case 'compass':
      return <Compass className={className} strokeWidth={strokeWidth} />;
    case 'award':
      return <Award className={className} strokeWidth={strokeWidth} />;
    case 'sparkles':
      return <Sparkles className={className} strokeWidth={strokeWidth} />;
    case 'lightbulb':
      return <Lightbulb className={className} strokeWidth={strokeWidth} />;
    case 'globe':
      return <Globe className={className} strokeWidth={strokeWidth} />;
    case 'music':
      return <Music className={className} strokeWidth={strokeWidth} />;
    case 'pen-tool':
      return <PenTool className={className} strokeWidth={strokeWidth} />;
    case 'calendar':
      return <Calendar className={className} strokeWidth={strokeWidth} />;
    case 'check-circle':
      return <CheckCircle2 className={className} strokeWidth={strokeWidth} />;
    case 'clapperboard':
      return <Clapperboard className={className} strokeWidth={strokeWidth} />;
    case 'gamepad-2':
      return <Gamepad2 className={className} strokeWidth={strokeWidth} />;
    case 'banknote':
      return <Banknote className={className} strokeWidth={strokeWidth} />;
    case 'home':
      return <Home className={className} strokeWidth={strokeWidth} />;
    case 'link-2':
      return <Link2 className={className} strokeWidth={strokeWidth} />;
    case 'book-open':
    default:
      return <BookOpen className={className} strokeWidth={strokeWidth} />;
  }
};

interface IconPickerControlProps {
  value: SubjectItemIconId;
  onChange: (next: SubjectItemIconId) => void;
  onSearchVaultImages?: (query: string) => VaultImageCandidate[];
  onResolveAssetUrl?: (raw: string) => string | undefined;
  accentBg?: string;
  accentText?: string;
}

/** Dual-source icon selector supporting Lucide icons AND local Obsidian vault images / uploaded icons. */
export const IconPickerControl: React.FC<IconPickerControlProps> = ({
  value,
  onChange,
  onSearchVaultImages,
  onResolveAssetUrl,
  accentBg = '#231F1C',
  accentText = '#FFFCF0',
}) => {
  const [tab, setTab] = useState<'lucide' | 'vault'>(() =>
    isCustomImageIcon(value) ? 'vault' : 'lucide',
  );
  const [vaultQuery, setVaultQuery] = useState('');
  const [pathInput, setPathInput] = useState(() =>
    isCustomImageIcon(value) ? value : '',
  );
  const fileRef = useRef<HTMLInputElement | null>(null);

  const imageCandidates = useMemo(
    () => (tab === 'vault' && onSearchVaultImages ? onSearchVaultImages(vaultQuery) : []),
    [tab, vaultQuery, onSearchVaultImages],
  );

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChange(reader.result);
        setPathInput('');
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex rounded-xl border-2 border-[#231F1C] bg-[#F2E9D5] p-0.5">
          <button
            type="button"
            onClick={() => setTab('lucide')}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-pixel text-[8px] font-bold cursor-pointer ${
              tab === 'lucide'
                ? 'bg-[#231F1C] text-[#FFFCF0]'
                : 'text-[#5A5147] hover:text-[#231F1C]'
            }`}
          >
            <Sparkles className="h-3 w-3" />
            <span>LUCIDE</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('vault')}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-pixel text-[8px] font-bold cursor-pointer ${
              tab === 'vault'
                ? 'bg-[#231F1C] text-[#FFFCF0]'
                : 'text-[#5A5147] hover:text-[#231F1C]'
            }`}
          >
            <ImageIcon className="h-3 w-3" />
            <span>VAULT IMG</span>
          </button>
        </div>

        {tab === 'vault' && (
          <>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1 rounded-lg border border-[#CBBFA8] bg-white px-2 py-1 text-[11px] font-semibold text-[#231F1C] hover:border-[#231F1C] cursor-pointer"
              title="Upload local image file"
            >
              <Upload className="h-3 w-3" />
              <span>File</span>
            </button>
          </>
        )}
      </div>

      {tab === 'lucide' ? (
        <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-8">
          {ITEM_ICON_META.map((item) => {
            const active = value === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChange(item.id)}
                title={item.label}
                aria-label={`Choose ${item.label} icon`}
                className={`flex h-9 w-full items-center justify-center rounded-xl border-2 transition-transform cursor-pointer ${
                  active
                    ? 'border-[#231F1C] scale-105 shadow-[0_2px_0_0_#231F1C]'
                    : 'border-[#DFD3BD] bg-white text-[#4A423B] hover:border-[#231F1C]'
                }`}
                style={
                  active ? { backgroundColor: accentBg, color: accentText } : undefined
                }
              >
                <SubjectItemIcon name={item.id} className="h-4.5 w-4.5" />
              </button>
            );
          })}
        </div>
      ) : (
        <div className="space-y-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7B7166]" />
            <input
              type="text"
              value={vaultQuery}
              onChange={(e) => setVaultQuery(e.target.value)}
              placeholder="Search vault icons (.png, .svg, .webp)..."
              className="h-9 w-full rounded-xl border-2 border-[#D4C7B0] bg-white pl-8 pr-3 text-xs font-medium text-[#231F1C] placeholder:text-[#9A8F82] focus:border-[#231F1C] focus:outline-none"
            />
          </div>

          {imageCandidates.length > 0 ? (
            <div className="grid max-h-36 grid-cols-4 gap-1.5 overflow-y-auto pr-0.5 sm:grid-cols-5">
              {imageCandidates.map((img) => {
                const wikilink = `[[${img.path}]]`;
                const active =
                  value === wikilink || value === img.path || value === img.previewUrl;
                const src = img.previewUrl ?? onResolveAssetUrl?.(img.path);
                return (
                  <button
                    key={img.path}
                    type="button"
                    onClick={() => {
                      const nextVal = img.path.startsWith('data:image/')
                        ? img.path
                        : `[[${img.path}]]`;
                      onChange(nextVal);
                      setPathInput(nextVal);
                    }}
                    title={`${img.basename}.${img.extension} (${img.folderLabel})`}
                    className={`flex flex-col items-center gap-1 rounded-xl border-2 p-1.5 transition-transform cursor-pointer ${
                      active
                        ? 'border-[#231F1C] bg-[#FFF2D1] shadow-[0_2px_0_0_#231F1C]'
                        : 'border-[#DFD3BD] bg-white hover:border-[#231F1C]'
                    }`}
                  >
                    <div className="h-9 w-9 overflow-hidden rounded-lg bg-[#F4ECD9]">
                      {src ? (
                        <img
                          src={src}
                          alt={img.basename}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[#7B7166]">
                          <ImageIcon className="h-4 w-4" />
                        </div>
                      )}
                    </div>
                    <span className="w-full truncate text-center text-[9px] font-semibold text-[#38312B]">
                      {img.basename}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-[#D4C7B0] bg-[#FAF4E4] px-3 py-2 text-[11px] text-[#6E645A]">
              No matching vault images found. Paste a wikilink or upload a file.
            </p>
          )}

          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={pathInput}
              onChange={(e) => setPathInput(e.target.value)}
              placeholder="[[Icons/heart.png]] or image URL"
              className="h-8 min-w-0 flex-1 rounded-lg border border-[#D4C7B0] bg-white px-2.5 font-mono text-[11px] text-[#231F1C] placeholder:text-[#9A8F82] focus:border-[#231F1C] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                const clean = pathInput.trim();
                if (clean) onChange(clean);
              }}
              className="h-8 shrink-0 rounded-lg border-2 border-[#231F1C] bg-[#FFFCF0] px-2.5 font-pixel text-[8px] font-bold text-[#231F1C] hover:bg-[#F3EAD5] cursor-pointer"
            >
              USE
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
