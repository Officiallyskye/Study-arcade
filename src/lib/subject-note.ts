import { ConfidenceLevel, DeckIconName, LessonStatus, diffDays, formatShortDate } from './arcade';
import {
  formatEmojiIconValue,
  isEmojiIconValue,
  isImageOrSvgIconValue,
  isRawEmojiString,
  normalizeIconTokenToSlug,
} from './icon-resolver';

export type SubjectColorPreset =
  | 'orange'
  | 'coral'
  | 'crimson'
  | 'rose'
  | 'sakura'
  | 'magenta'
  | 'plum'
  | 'violet'
  | 'lavender'
  | 'indigo'
  | 'cobalt'
  | 'blue'
  | 'sky'
  | 'glacier'
  | 'cyan'
  | 'teal'
  | 'mint'
  | 'emerald'
  | 'jade'
  | 'green'
  | 'matcha'
  | 'sage'
  | 'olive'
  | 'lime'
  | 'butter'
  | 'amber'
  | 'peach'
  | 'bronze'
  | 'cream'
  | 'slate'
  | 'midnight'
  | 'charcoal';

export interface SubjectColorPalette {
  id: SubjectColorPreset;
  label: string;
  swatch: string;
  gradient: string;
  tabBg: string;
  accentBg: string;
  accentText: string;
  softBg: string;
  softText: string;
  darkSoftBg: string;
  darkSoftText: string;
  isLightSwatch?: boolean;
}

interface UnifiedPresetDef {
  id: SubjectColorPreset;
  label: string;
  swatch: string;
  gradStart: string;
  gradMid: string;
  gradEnd: string;
  tabBg: string;
  bumperBg: string;
  bezelBg: string;
  buttonAccent: string;
  softBg: string;
  softText: string;
  darkSoftBg: string;
  darkSoftText: string;
  isLight?: boolean;
  translucent?: boolean;
}

const UNIFIED_COLOR_PRESETS: UnifiedPresetDef[] = [
  { id: 'orange', label: 'Spice Orange', swatch: '#D65D2E', gradStart: '#E66F40', gradMid: '#CC5427', gradEnd: '#AD421B', tabBg: '#8A3012', bumperBg: '#F09169', bezelBg: '#26201D', buttonAccent: '#FBC052', softBg: '#FBD9C9', softText: '#9E3916', darkSoftBg: '#3D2218', darkSoftText: '#F6A382' },
  { id: 'coral', label: 'Coral Punch', swatch: '#DF5A49', gradStart: '#ED6B5B', gradMid: '#D64F3E', gradEnd: '#B53B2C', tabBg: '#87291E', bumperBg: '#F49386', bezelBg: '#2A1E1D', buttonAccent: '#FFE08A', softBg: '#FCDAD5', softText: '#A33022', darkSoftBg: '#3E201D', darkSoftText: '#F8A095' },
  { id: 'crimson', label: 'Famicom Red', swatch: '#C23841', gradStart: '#D44851', gradMid: '#B83039', gradEnd: '#942129', tabBg: '#6B161C', bumperBg: '#E67A81', bezelBg: '#291B1C', buttonAccent: '#FBC052', softBg: '#F9D6D9', softText: '#8F1E26', darkSoftBg: '#3B1C1F', darkSoftText: '#F4989E' },
  { id: 'rose', label: 'Berry Rose', swatch: '#CC4B6B', gradStart: '#DE5E7E', gradMid: '#BF3E5E', gradEnd: '#992B47', tabBg: '#731E34', bumperBg: '#EB88A1', bezelBg: '#2B1B22', buttonAccent: '#FFE08A', softBg: '#FBDCE4', softText: '#942441', darkSoftBg: '#3C1D27', darkSoftText: '#F59BB3' },
  { id: 'sakura', label: 'Sakura Pink', swatch: '#F0B2C4', gradStart: '#F9CEDB', gradMid: '#EEAFC2', gradEnd: '#DC95AA', tabBg: '#B87287', bumperBg: '#DF9BB0', bezelBg: '#2C2125', buttonAccent: '#C23841', softBg: '#FCE8EE', softText: '#8E3550', darkSoftBg: '#3A232B', darkSoftText: '#F7C1D1', isLight: true },
  { id: 'magenta', label: 'Berry Pop', swatch: '#B33B86', gradStart: '#C74B98', gradMid: '#A6337B', gradEnd: '#82235F', tabBg: '#5E1644', bumperBg: '#DC80B9', bezelBg: '#291B24', buttonAccent: '#D9F04E', softBg: '#F7D8EC', softText: '#821F5E', darkSoftBg: '#391D30', darkSoftText: '#EC9BD0' },
  { id: 'plum', label: 'Royal Plum', swatch: '#8446A8', gradStart: '#9656BA', gradMid: '#783C9C', gradEnd: '#5C2B7A', tabBg: '#411C59', bumperBg: '#B886D6', bezelBg: '#241B2B', buttonAccent: '#FBC052', softBg: '#EEDDF7', softText: '#612A82', darkSoftBg: '#2F1F3B', darkSoftText: '#D2A8EE' },
  { id: 'violet', label: 'Atomic Purple', swatch: '#6B50CC', gradStart: '#7E62E0', gradMid: '#5E43BD', gradEnd: '#473094', tabBg: '#33206E', bumperBg: '#9F88ED', bezelBg: '#211C33', buttonAccent: '#D9F04E', softBg: '#E6E0FA', softText: '#473099', darkSoftBg: '#292244', darkSoftText: '#BDB0FA', translucent: true },
  { id: 'lavender', label: 'Soft Lavender', swatch: '#9282D8', gradStart: '#A899EB', gradMid: '#8A7AD0', gradEnd: '#6E5EB5', tabBg: '#514294', bumperBg: '#BDB2F2', bezelBg: '#232033', buttonAccent: '#FFE08A', softBg: '#ECE8FB', softText: '#4D3D94', darkSoftBg: '#2A2540', darkSoftText: '#C8BEF7' },
  { id: 'indigo', label: 'Classic Indigo', swatch: '#4C5BD4', gradStart: '#5E6EE6', gradMid: '#4150C2', gradEnd: '#313D9C', tabBg: '#222B73', bumperBg: '#8592F0', bezelBg: '#1C2033', buttonAccent: '#64F5A3', softBg: '#E0E3FA', softText: '#2E3B9C', darkSoftBg: '#202544', darkSoftText: '#A8B3FA' },
  { id: 'cobalt', label: 'Cobalt', swatch: '#2F69C9', gradStart: '#427CDC', gradMid: '#275DB8', gradEnd: '#1B468F', tabBg: '#133269', bumperBg: '#74A1EB', bezelBg: '#182130', buttonAccent: '#6CE5FF', softBg: '#DAE7FC', softText: '#1C4B99', darkSoftBg: '#1B2840', darkSoftText: '#96BDF7' },
  { id: 'blue', label: 'Ocean Blue', swatch: '#2780C2', gradStart: '#3893D6', gradMid: '#2172B0', gradEnd: '#175687', tabBg: '#103D61', bumperBg: '#6CB4E8', bezelBg: '#17232E', buttonAccent: '#FBC052', softBg: '#D6ECFA', softText: '#155585', darkSoftBg: '#182B3B', darkSoftText: '#8CC9F2' },
  { id: 'sky', label: 'Glacier Sky', swatch: '#2092B2', gradStart: '#30A5C6', gradMid: '#1A83A1', gradEnd: '#12647C', tabBg: '#0C4859', bumperBg: '#69C4DE', bezelBg: '#16252B', buttonAccent: '#FFE08A', softBg: '#D4F0F7', softText: '#115F75', darkSoftBg: '#162E36', darkSoftText: '#84D6EC' },
  { id: 'glacier', label: 'Clear Glacier', swatch: '#8BC5D9', gradStart: '#B2DCEB', gradMid: '#8EC6DA', gradEnd: '#6DAAC0', tabBg: '#4E869B', bumperBg: '#7BB6CA', bezelBg: '#1D292F', buttonAccent: '#1B468F', softBg: '#E1F2F8', softText: '#1F5C70', darkSoftBg: '#1D2E35', darkSoftText: '#A8D8E8', translucent: true, isLight: true },
  { id: 'cyan', label: 'Retro Cyan', swatch: '#1E999E', gradStart: '#2DADB2', gradMid: '#188A8E', gradEnd: '#116B6E', tabBg: '#0B4D50', bumperBg: '#66C9CD', bezelBg: '#162628', buttonAccent: '#D9F04E', softBg: '#D2F0F1', softText: '#0F6366', darkSoftBg: '#163133', darkSoftText: '#7EDCE0' },
  { id: 'teal', label: 'Glacier Teal', swatch: '#2FA4A0', gradStart: '#3BB8B4', gradMid: '#248F8B', gradEnd: '#1A706D', tabBg: '#124D4A', bumperBg: '#6BD0CC', bezelBg: '#192628', buttonAccent: '#64F5A3', softBg: '#D3EEEC', softText: '#166865', darkSoftBg: '#193534', darkSoftText: '#75D9D5' },
  { id: 'mint', label: 'Gameboy Mint', swatch: '#299B75', gradStart: '#36B087', gradMid: '#218A66', gradEnd: '#176B4E', tabBg: '#0F4D38', bumperBg: '#69CCA9', bezelBg: '#172721', buttonAccent: '#FFE08A', softBg: '#D3F0E5', softText: '#146348', darkSoftBg: '#17342A', darkSoftText: '#7CE0BC' },
  { id: 'emerald', label: 'Emerald', swatch: '#34915E', gradStart: '#44A470', gradMid: '#2C8052', gradEnd: '#1F633E', tabBg: '#15472C', bumperBg: '#74C296', bezelBg: '#18261E', buttonAccent: '#D9F04E', softBg: '#D6EFE0', softText: '#1E5F3B', darkSoftBg: '#193224', darkSoftText: '#82D9A7' },
  { id: 'jade', label: 'OS-X1 Jade', swatch: '#538B5A', gradStart: '#6BA472', gradMid: '#4E8555', gradEnd: '#3B6B42', tabBg: '#2A4F30', bumperBg: '#8CC092', bezelBg: '#19211B', buttonAccent: '#E2E96E', softBg: '#DDF0DF', softText: '#2A5930', darkSoftBg: '#1F3122', darkSoftText: '#9BD2A2', translucent: true },
  { id: 'green', label: 'Forest Green', swatch: '#4B9661', gradStart: '#59A870', gradMid: '#3E8452', gradEnd: '#2D673E', tabBg: '#204A2C', bumperBg: '#81C494', bezelBg: '#1A271E', buttonAccent: '#D9F04E', softBg: '#DCEFE0', softText: '#2A613A', darkSoftBg: '#1E3524', darkSoftText: '#8CD6A2' },
  { id: 'matcha', label: 'Matcha', swatch: '#7A9E65', gradStart: '#8FB479', gradMid: '#72965D', gradEnd: '#587846', tabBg: '#3E5730', bumperBg: '#AECA9C', bezelBg: '#1E251B', buttonAccent: '#FFF2B2', softBg: '#E6F0DF', softText: '#3E5C2E', darkSoftBg: '#24301E', darkSoftText: '#B2CF9F' },
  { id: 'sage', label: 'Sage Leaf', swatch: '#5B875E', gradStart: '#6C996F', gradMid: '#4E7851', gradEnd: '#3B5E3E', tabBg: '#29432B', bumperBg: '#92B894', bezelBg: '#1C241D', buttonAccent: '#FBC052', softBg: '#E1ECE1', softText: '#355938', darkSoftBg: '#212E22', darkSoftText: '#A2C9A5' },
  { id: 'olive', label: 'Olive Moss', swatch: '#728238', gradStart: '#849646', gradMid: '#64732F', gradEnd: '#4C5822', tabBg: '#363F17', bumperBg: '#A8B86B', bezelBg: '#222419', buttonAccent: '#FFE08A', softBg: '#EAEED6', softText: '#48541F', darkSoftBg: '#2A2E1B', darkSoftText: '#C2D186' },
  { id: 'lime', label: 'Volt Lime', swatch: '#6A942B', gradStart: '#7BA838', gradMid: '#5D8324', gradEnd: '#46641A', tabBg: '#314711', bumperBg: '#9EC462', bezelBg: '#1F2517', buttonAccent: '#FBC052', softBg: '#E4F0D1', softText: '#3F5C15', darkSoftBg: '#263117', darkSoftText: '#B6DB7B' },
  { id: 'butter', label: 'Bricky Yellow', swatch: '#F0CE4E', gradStart: '#FAE078', gradMid: '#EECB48', gradEnd: '#D9B22E', tabBg: '#B38E1B', bumperBg: '#E5BE3B', bezelBg: '#292519', buttonAccent: '#C23841', softBg: '#FDF3CE', softText: '#755B0A', darkSoftBg: '#383017', darkSoftText: '#F6DE84', isLight: true },
  { id: 'amber', label: 'Gold Amber', swatch: '#C9821E', gradStart: '#DEA036', gradMid: '#C27B18', gradEnd: '#9C5E0C', tabBg: '#6E4206', bumperBg: '#ECC068', bezelBg: '#292217', buttonAccent: '#FFF2B2', softBg: '#FCECCF', softText: '#854E06', darkSoftBg: '#3B2B14', darkSoftText: '#F5C46E' },
  { id: 'peach', label: 'Peach Cream', swatch: '#F2BE9B', gradStart: '#FAD5BA', gradMid: '#F0B995', gradEnd: '#DC9F78', tabBg: '#B57B56', bumperBg: '#E3A782', bezelBg: '#2B221D', buttonAccent: '#AD421B', softBg: '#FDECE0', softText: '#8C4820', darkSoftBg: '#3B281E', darkSoftText: '#F7CBB0', isLight: true },
  { id: 'bronze', label: 'Copper Clay', swatch: '#9E5C3B', gradStart: '#B26E4B', gradMid: '#8F5031', gradEnd: '#703D23', tabBg: '#4F2A17', bumperBg: '#CC9476', bezelBg: '#261E1A', buttonAccent: '#FBC052', softBg: '#F2E1D8', softText: '#6E3B21', darkSoftBg: '#33221A', darkSoftText: '#DFA486' },
  { id: 'cream', label: 'Retro Cream', swatch: '#DDD3BC', gradStart: '#FAF5E8', gradMid: '#ECE4D0', gradEnd: '#D8CEB6', tabBg: '#B8AD94', bumperBg: '#CFC4AA', bezelBg: '#2C2826', buttonAccent: '#D65D2E', softBg: '#F2ECDC', softText: '#4F473D', darkSoftBg: '#34302A', darkSoftText: '#E8DFCC', isLight: true },
  { id: 'slate', label: 'Graphite Slate', swatch: '#4B5768', gradStart: '#5E6C80', gradMid: '#455061', gradEnd: '#333C4A', tabBg: '#222933', bumperBg: '#8391A6', bezelBg: '#1B1F26', buttonAccent: '#64F5A3', softBg: '#E2E7EE', softText: '#333E4D', darkSoftBg: '#252B34', darkSoftText: '#B4C0D1' },
  { id: 'midnight', label: 'Midnight Ink', swatch: '#232C44', gradStart: '#323E5E', gradMid: '#212A42', gradEnd: '#161C2E', tabBg: '#0E121F', bumperBg: '#4E5D85', bezelBg: '#121622', buttonAccent: '#6CE5FF', softBg: '#DFE4F2', softText: '#1F2A47', darkSoftBg: '#1B2235', darkSoftText: '#A8B7DE' },
  { id: 'charcoal', label: 'Onyx', swatch: '#32373F', gradStart: '#444A54', gradMid: '#2E333B', gradEnd: '#20242A', tabBg: '#15181C', bumperBg: '#646C78', bezelBg: '#16181C', buttonAccent: '#FBC052', softBg: '#E4E5E8', softText: '#2A2E35', darkSoftBg: '#262A30', darkSoftText: '#C9CDD4' },
];

export const SUBJECT_COLOR_PRESETS: SubjectColorPalette[] = UNIFIED_COLOR_PRESETS.map((p) => ({
  id: p.id,
  label: p.label,
  swatch: p.swatch,
  gradient: `linear-gradient(135deg, ${p.gradStart}, ${p.gradEnd})`,
  tabBg: p.tabBg,
  accentBg: p.swatch,
  accentText: p.isLight ? '#231F1C' : '#FFFFFF',
  softBg: p.softBg,
  softText: p.softText,
  darkSoftBg: p.darkSoftBg,
  darkSoftText: p.darkSoftText,
  isLightSwatch: p.isLight,
}));

export function normalizeSubjectColor(
  raw: unknown,
  fallback: SubjectColorPreset = 'orange',
): SubjectColorPreset {
  if (typeof raw === 'string') {
    const clean = raw.trim().toLowerCase();
    if (SUBJECT_COLOR_PRESETS.some((p) => p.id === clean)) {
      return clean as SubjectColorPreset;
    }
    if (clean === 'terra' || clean === 'terracotta') return 'orange';
    if (clean === 'atomic-purple' || clean === 'purple') return 'violet';
  }
  return fallback;
}

export function getSubjectColorPalette(color: SubjectColorPreset): SubjectColorPalette {
  return SUBJECT_COLOR_PRESETS.find((p) => p.id === color) ?? SUBJECT_COLOR_PRESETS[0];
}

export type GbaShellId = SubjectColorPreset;

export interface GbaShellPalette {
  id: GbaShellId;
  label: string;
  swatch: string;
  bodyGradient: string;
  bumperBg: string;
  bezelBg: string;
  buttonAccent: string;
  textColor: string;
  mutedText: string;
  translucent?: boolean;
  isLight?: boolean;
}

export const GBA_SHELL_PRESETS: GbaShellPalette[] = UNIFIED_COLOR_PRESETS.map((p) => ({
  id: p.id,
  label: p.label,
  swatch: p.swatch,
  bodyGradient: `linear-gradient(155deg, ${p.gradStart} 0%, ${p.gradMid} 55%, ${p.gradEnd} 100%)`,
  bumperBg: p.bumperBg,
  bezelBg: p.bezelBg,
  buttonAccent: p.buttonAccent,
  textColor: p.isLight ? '#231F1C' : '#FFFDF9',
  mutedText: p.isLight ? 'rgba(35, 31, 28, 0.72)' : 'rgba(255, 253, 249, 0.78)',
  translucent: p.translucent,
  isLight: p.isLight,
}));

export function normalizeGbaShell(
  raw: unknown,
  fallbackColor: SubjectColorPreset = 'orange',
): GbaShellId {
  return normalizeSubjectColor(raw, fallbackColor);
}

export function getGbaShellPalette(id: GbaShellId): GbaShellPalette {
  const normalized = normalizeSubjectColor(id, 'orange');
  return GBA_SHELL_PRESETS.find((p) => p.id === normalized) ?? GBA_SHELL_PRESETS[0];
}

export type GbaLcdTintId =
  | 'green'
  | 'lime'
  | 'jade'
  | 'mint'
  | 'amber'
  | 'peach'
  | 'sakura'
  | 'lavender'
  | 'glacier'
  | 'cream'
  | 'indigo'
  | 'oled';

export interface GbaLcdPalette {
  id: GbaLcdTintId;
  label: string;
  swatch: string;
  bg: string;
  ink: string;
  mutedInk: string;
  barFill: string;
  barTrack: string;
  gridLine: string;
}

export const GBA_LCD_PRESETS: GbaLcdPalette[] = [
  {
    id: 'green',
    label: 'Classic Green',
    swatch: '#8BC31F',
    bg: 'linear-gradient(180deg, #98CE24 0%, #86BD1A 100%)',
    ink: '#172909',
    mutedInk: 'rgba(23, 41, 9, 0.80)',
    barFill: '#1B300B',
    barTrack: 'rgba(23, 41, 9, 0.2)',
    gridLine: 'rgba(23, 41, 9, 0.06)',
  },
  {
    id: 'lime',
    label: 'Bricky Lime',
    swatch: '#C5DF3C',
    bg: 'linear-gradient(180deg, #D2EC4B 0%, #B8D42E 100%)',
    ink: '#1E2806',
    mutedInk: 'rgba(30, 40, 6, 0.72)',
    barFill: '#1E2806',
    barTrack: 'rgba(30, 40, 6, 0.18)',
    gridLine: 'rgba(30, 40, 6, 0.055)',
  },
  {
    id: 'jade',
    label: 'Jade Matrix',
    swatch: '#8FC19B',
    bg: 'linear-gradient(180deg, #A3D1AE 0%, #7FB38C 100%)',
    ink: '#122618',
    mutedInk: 'rgba(18, 38, 24, 0.80)',
    barFill: '#16331F',
    barTrack: 'rgba(18, 38, 24, 0.18)',
    gridLine: 'rgba(18, 38, 24, 0.055)',
  },
  {
    id: 'mint',
    label: 'Mint Frost',
    swatch: '#A7E2D2',
    bg: 'linear-gradient(180deg, #BDF0E2 0%, #92D4C2 100%)',
    ink: '#0F2E27',
    mutedInk: 'rgba(15, 46, 39, 0.76)',
    barFill: '#114237',
    barTrack: 'rgba(15, 46, 39, 0.16)',
    gridLine: 'rgba(15, 46, 39, 0.05)',
  },
  {
    id: 'amber',
    label: 'Backlit Amber',
    swatch: '#F2B84B',
    bg: 'linear-gradient(180deg, #F8CA65 0%, #E7AE3E 100%)',
    ink: '#2E1C04',
    mutedInk: 'rgba(46, 28, 4, 0.75)',
    barFill: '#331F05',
    barTrack: 'rgba(46, 28, 4, 0.18)',
    gridLine: 'rgba(46, 28, 4, 0.055)',
  },
  {
    id: 'peach',
    label: 'Sunset Peach',
    swatch: '#F6C7AE',
    bg: 'linear-gradient(180deg, #FCD9C6 0%, #EEB598 100%)',
    ink: '#381B0E',
    mutedInk: 'rgba(56, 27, 14, 0.74)',
    barFill: '#6B2B11',
    barTrack: 'rgba(56, 27, 14, 0.16)',
    gridLine: 'rgba(56, 27, 14, 0.05)',
  },
  {
    id: 'sakura',
    label: 'Sakura Glow',
    swatch: '#F6C6D4',
    bg: 'linear-gradient(180deg, #FCD9E4 0%, #EEB3C5 100%)',
    ink: '#3A1421',
    mutedInk: 'rgba(58, 20, 33, 0.72)',
    barFill: '#7A2240',
    barTrack: 'rgba(58, 20, 33, 0.15)',
    gridLine: 'rgba(58, 20, 33, 0.045)',
  },
  {
    id: 'lavender',
    label: 'Lavender Mist',
    swatch: '#CFC4F4',
    bg: 'linear-gradient(180deg, #DFD7FB 0%, #BEB1EC 100%)',
    ink: '#1E153D',
    mutedInk: 'rgba(30, 21, 61, 0.73)',
    barFill: '#3F2D85',
    barTrack: 'rgba(30, 21, 61, 0.16)',
    gridLine: 'rgba(30, 21, 61, 0.05)',
  },
  {
    id: 'glacier',
    label: 'Glacier Ice',
    swatch: '#AED8EC',
    bg: 'linear-gradient(180deg, #C7E6F5 0%, #94C7E0 100%)',
    ink: '#0F2633',
    mutedInk: 'rgba(15, 38, 51, 0.75)',
    barFill: '#134966',
    barTrack: 'rgba(15, 38, 51, 0.16)',
    gridLine: 'rgba(15, 38, 51, 0.05)',
  },
  {
    id: 'cream',
    label: 'Pocket Cream',
    swatch: '#F5EFE0',
    bg: 'linear-gradient(180deg, #FBF8EE 0%, #EDE5D0 100%)',
    ink: '#231F1C',
    mutedInk: 'rgba(35, 31, 28, 0.65)',
    barFill: '#196E6B',
    barTrack: 'rgba(35, 31, 28, 0.14)',
    gridLine: 'rgba(35, 31, 28, 0.045)',
  },
  {
    id: 'indigo',
    label: 'Crisp Phosphor',
    swatch: '#1B2A32',
    bg: 'linear-gradient(180deg, #1B2D36 0%, #111E25 100%)',
    ink: '#78F7B5',
    mutedInk: 'rgba(120, 247, 181, 0.72)',
    barFill: '#78F7B5',
    barTrack: 'rgba(120, 247, 181, 0.18)',
    gridLine: 'rgba(255, 255, 255, 0.04)',
  },
  {
    id: 'oled',
    label: 'Midnight OLED',
    swatch: '#161822',
    bg: 'linear-gradient(180deg, #1C2030 0%, #11131D 100%)',
    ink: '#FBC052',
    mutedInk: 'rgba(251, 192, 82, 0.72)',
    barFill: '#FBC052',
    barTrack: 'rgba(251, 192, 82, 0.18)',
    gridLine: 'rgba(255, 255, 255, 0.04)',
  },
];

export function normalizeGbaLcd(raw: unknown): GbaLcdTintId {
  if (typeof raw === 'string') {
    const clean = raw.trim().toLowerCase();
    if (GBA_LCD_PRESETS.some((p) => p.id === clean)) {
      return clean as GbaLcdTintId;
    }
  }
  return 'green';
}

export function getGbaLcdPalette(id: GbaLcdTintId): GbaLcdPalette {
  return GBA_LCD_PRESETS.find((p) => p.id === id) ?? GBA_LCD_PRESETS[0];
}

export type GbaStickerId = 'none' | 'study' | 'locked' | 'exam' | 'clinical' | 'cozy' | 'yield';

export interface GbaStickerPreset {
  id: GbaStickerId;
  label: string;
  bg: string;
  text: string;
}

export const GBA_STICKER_PRESETS: GbaStickerPreset[] = [
  { id: 'none', label: 'None', bg: 'transparent', text: 'inherit' },
  { id: 'study', label: 'STUDY', bg: '#FBC052', text: '#231F1C' },
  { id: 'locked', label: 'LOCKED IN', bg: '#64F5A3', text: '#142419' },
  { id: 'exam', label: 'EXAM MODE', bg: '#F16A4B', text: '#FFFFFF' },
  { id: 'clinical', label: 'CLINICAL', bg: '#5AD3CF', text: '#0F2C2B' },
  { id: 'cozy', label: 'COZY', bg: '#F9C5D1', text: '#3D1521' },
  { id: 'yield', label: 'HI-YIELD', bg: '#D9F04E', text: '#1D2404' },
];

export function normalizeGbaSticker(raw: unknown): GbaStickerId {
  if (typeof raw === 'string') {
    const clean = raw.trim().toLowerCase();
    if (GBA_STICKER_PRESETS.some((p) => p.id === clean)) {
      return clean as GbaStickerId;
    }
  }
  return 'none';
}

export function getGbaStickerPreset(id: GbaStickerId): GbaStickerPreset {
  return GBA_STICKER_PRESETS.find((p) => p.id === id) ?? GBA_STICKER_PRESETS[0];
}

export type SubjectLucideIconId =
  | 'book-open'
  | 'flask-conical'
  | 'heart-pulse'
  | 'brain'
  | 'dna'
  | 'microscope'
  | 'pill'
  | 'stethoscope'
  | 'syringe'
  | 'shield'
  | 'zap'
  | 'flame'
  | 'star'
  | 'target'
  | 'layers'
  | 'cpu'
  | 'compass'
  | 'clipboard-list'
  | 'award'
  | 'graduation-cap'
  | 'leaf'
  | 'file-code'
  | 'folder-open'
  | 'sparkles';

/** Accepts either a built-in Lucide icon ID or a local vault image path / wikilink / URL / data URL. */
export type SubjectItemIconId = SubjectLucideIconId | (string & {});

export interface VaultImageCandidate {
  path: string;
  basename: string;
  extension: string;
  folderLabel: string;
  previewUrl?: string;
}

export const SUBJECT_ITEM_ICON_IDS: SubjectLucideIconId[] = [
  'book-open',
  'flask-conical',
  'heart-pulse',
  'brain',
  'dna',
  'microscope',
  'pill',
  'stethoscope',
  'syringe',
  'shield',
  'zap',
  'flame',
  'star',
  'target',
  'layers',
  'cpu',
  'compass',
  'clipboard-list',
  'award',
  'graduation-cap',
  'leaf',
  'file-code',
  'folder-open',
  'sparkles',
];

const IMAGE_EXT_RE = /\.(png|jpe?g|svg|webp|gif|avif|ico|bmp)$/i;

export function isCustomImageIcon(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (/^(data:image\/|https?:\/\/|app:\/\/|capacitor:\/\/|\/assets\/)/i.test(trimmed)) {
    return true;
  }
  if (/^\[\[[^\]]+\]\]$/.test(trimmed)) {
    const inner = trimmed.slice(2, -2).split('|')[0].trim();
    return IMAGE_EXT_RE.test(inner) || inner.includes('/');
  }
  if (IMAGE_EXT_RE.test(trimmed)) return true;
  return false;
}

export function normalizeItemIcon(
  raw: unknown,
  fallback: SubjectLucideIconId = 'book-open',
): SubjectItemIconId {
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return fallback;
    if (isEmojiIconValue(trimmed)) return trimmed;
    if (isRawEmojiString(trimmed)) return formatEmojiIconValue(trimmed);
    if (isCustomImageIcon(trimmed) || isImageOrSvgIconValue(trimmed)) return trimmed;
    const slug = normalizeIconTokenToSlug(trimmed);
    if (slug) return slug;
    const clean = trimmed.toLowerCase().replace(/^(li|lucide)[-_]/, '');
    if (SUBJECT_ITEM_ICON_IDS.includes(clean as SubjectLucideIconId)) {
      return clean as SubjectLucideIconId;
    }
  }
  return fallback;
}

export interface SubjectCollectionItemMeta {
  icon?: SubjectItemIconId;
  color?: SubjectColorPreset;
  due?: string;
  done?: boolean;
}

export interface ExamPlanEntry {
  date?: string;
  target?: string;
  coverage: string[];
  notes?: string;
}

export interface SubjectExamPlans {
  midterm: ExamPlanEntry;
  final: ExamPlanEntry;
}

export function normalizeExamPlans(raw: unknown): SubjectExamPlans {
  const empty = (): ExamPlanEntry => ({ date: '', target: '', coverage: [], notes: '' });
  if (!raw || typeof raw !== 'object') {
    return { midterm: empty(), final: empty() };
  }
  const obj = raw as Record<string, unknown>;
  const parseEntry = (entry: unknown): ExamPlanEntry => {
    if (!entry || typeof entry !== 'object') return empty();
    const e = entry as Record<string, unknown>;
    return {
      date: typeof e.date === 'string' ? e.date.trim() : '',
      target: e.target !== undefined && e.target !== null ? String(e.target).trim() : '',
      coverage: Array.isArray(e.coverage)
        ? e.coverage.map((c) => String(c).trim()).filter(Boolean)
        : [],
      notes: typeof e.notes === 'string' ? e.notes : '',
    };
  };
  return {
    midterm: parseEntry(obj.midterm),
    final: parseEntry(obj.final),
  };
}

export const LESSON_STATUS_CYCLE: LessonStatus[] = ['not-started', 'ongoing', 'done'];

export function normalizeLessonStatus(raw: unknown): LessonStatus {
  const cleaned = String(raw ?? '')
    .toLowerCase()
    .replace(/[^a-z\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
  if (cleaned === 'done' || cleaned === 'completed') return 'done';
  if (cleaned === 'not-started' || cleaned === 'notstarted' || cleaned === 'todo') {
    return 'not-started';
  }
  return 'ongoing';
}

export function nextLessonStatus(current: LessonStatus): LessonStatus {
  const idx = LESSON_STATUS_CYCLE.indexOf(current);
  return LESSON_STATUS_CYCLE[(idx + 1) % LESSON_STATUS_CYCLE.length];
}

export function formatLessonStatusLabel(status: LessonStatus): string {
  if (status === 'not-started') return 'Not started';
  if (status === 'done') return 'Done';
  return 'Ongoing';
}

export type ConfidenceFormat = 'number' | 'text';

export function parseDualConfidence(raw: unknown): {
  level: ConfidenceLevel | undefined;
  format: ConfidenceFormat;
} {
  if (raw === null || raw === undefined || raw === '') {
    return { level: undefined, format: 'number' };
  }
  if (typeof raw === 'number' || /^[123]$/.test(String(raw).trim())) {
    const n = Math.round(Number(raw));
    if (n === 1) return { level: 'shaky', format: 'number' };
    if (n === 2) return { level: 'okay', format: 'number' };
    if (n === 3) return { level: 'solid', format: 'number' };
    return { level: undefined, format: 'number' };
  }
  const s = String(raw).trim().toLowerCase();
  if (s === 'shaky' || s === 'low') return { level: 'shaky', format: 'text' };
  if (s === 'okay' || s === 'medium' || s === 'ok') return { level: 'okay', format: 'text' };
  if (s === 'solid' || s === 'high') return { level: 'solid', format: 'text' };
  return { level: undefined, format: 'number' };
}

export function confidenceToDots(level?: ConfidenceLevel): 0 | 1 | 2 | 3 {
  if (level === 'shaky') return 1;
  if (level === 'okay') return 2;
  if (level === 'solid') return 3;
  return 0;
}

export function dotsToConfidence(dots: number): ConfidenceLevel | undefined {
  if (dots === 1) return 'shaky';
  if (dots === 2) return 'okay';
  if (dots === 3) return 'solid';
  return undefined;
}

export function serializeDualConfidence(
  level: ConfidenceLevel | undefined,
  format: ConfidenceFormat = 'number',
): number | ConfidenceLevel | undefined {
  if (!level) return undefined;
  if (format === 'text') return level;
  return confidenceToDots(level);
}

export function cycleConfidenceLevel(current?: ConfidenceLevel): ConfidenceLevel | undefined {
  const nextDots = (confidenceToDots(current) + 1) % 4;
  return dotsToConfidence(nextDots);
}

export interface SubjectProjectItem {
  key: string;
  path: string;
  display: string;
  rawLink: string;
  exists: boolean;
  lastEditedLabel?: string;
  kind?: 'project' | 'activity';
  icon?: SubjectItemIconId;
  iconColor?: string;
  color?: SubjectColorPreset;
  due?: string;
  done?: boolean;
}

export function parseProjectLink(raw: unknown): { path: string; display: string; rawLink: string } | null {
  if (raw == null) return null;
  let str: string;
  if (Array.isArray(raw)) {
    // Handle nested YAML array created by unquoted [[wikilink]]
    const inner = String(raw.flat(Infinity)[0] ?? '').trim();
    if (!inner) return null;
    str = `[[${inner}]]`;
  } else if (typeof raw === 'object' && 'path' in raw) {
    const obj = raw as { path?: string; display?: string };
    if (!obj.path) return null;
    str = `[[${obj.path}${obj.display ? `|${obj.display}` : ''}]]`;
  } else {
    str = String(raw).trim();
  }
  if (!str) return null;
  const match = str.match(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/);
  const path = (match ? match[1] : str).trim();
  if (!path) return null;
  const display = (match && match[2] ? match[2] : path.split('/').pop()?.replace(/\.md$/i, '') ?? path).trim();
  return { path, display, rawLink: `[[${path}${match?.[2] ? `|${match[2]}` : ''}]]` };
}

export interface SubjectLessonRecord {
  id: string;
  path: string;
  topic: string;
  unit: number;
  subUnit?: string;
  status: LessonStatus;
  icon?: SubjectItemIconId;
  iconColor?: string;
  confidence?: ConfidenceLevel;
  confidenceFormat: ConfidenceFormat;
  quizDate?: string;
  quizRaw?: string;
  quizName?: string;
  quizScore?: number;
  quizTotal?: number;
  quizDone?: boolean | null;
  quizPointers?: string;
  lastEditedISO: string;
}

export interface DedupedQuizRecord {
  key: string;
  name: string;
  date?: string;
  raw?: string;
  diffDays: number | null;
  done: boolean;
  explicitDone: boolean | null;
  score: number | null;
  total: number | null;
  pct: number | null;
  pointers?: string;
  lessonIds: string[];
}

export interface QuizUpdatePayload {
  quizDate: string | null;
  quizName: string | null;
  quizScore: number | null;
  quizTotal: number | null;
  quizDone: boolean | null;
  quizPointers?: string | null;
  lessonIds: string[];
  previousLessonIds: string[];
}

export interface NewLessonPayload {
  unit: number;
  subUnit: string;
  topic: string;
}

export interface SubjectNoteMetadata {
  id: string;
  notePath: string;
  courseNumber: string;
  courseTitle: string;
  icon: DeckIconName | (string & {});
  iconColor?: string;
  taskTag: string;
  year?: number | string;
  semester?: number | string;
  units?: number | string;
  instructor?: string;
  room?: string;
  color: SubjectColorPreset;
  gbaShell?: GbaShellId;
  gbaLcd?: GbaLcdTintId;
  gbaModel?: string;
  gbaSticker?: GbaStickerId;
  gbaDetailed?: boolean;
  gbaScanlines?: boolean;
  term: string;
  lessonFolder: string;
  lessonTemplate: string;
  showScores: boolean;
  ankiDefault: boolean;
  term1?: string;
  term2?: string;
  examPlans?: SubjectExamPlans;
  coverUrl?: string;
}

export interface VaultSearchCandidate {
  path: string;
  basename: string;
  folderLabel: string;
}

export function formatScoreNum(n: number): string {
  return String(Math.round(n * 100) / 100);
}

export function getLessonQuiz(
  lesson: SubjectLessonRecord,
  todayISO: string,
): Omit<DedupedQuizRecord, 'lessonIds'> | null {
  const date = lesson.quizDate?.trim() || undefined;
  const raw = !date && lesson.quizRaw ? lesson.quizRaw.trim() : '';
  const name = lesson.quizName?.trim() || '';
  const hasScore = typeof lesson.quizScore === 'number' && !Number.isNaN(lesson.quizScore);
  const hasTotal = typeof lesson.quizTotal === 'number' && lesson.quizTotal > 0;

  if (!date && !name && !hasScore && (!raw || raw === '-')) return null;

  const delta = date ? diffDays(todayISO, date) : null;
  const explicitDone =
    lesson.quizDone === true ? true : lesson.quizDone === false ? false : null;
  const done =
    explicitDone ??
    (/finish|done|taken|passed/i.test(raw) || (Boolean(date) && date! < todayISO));

  const score = hasScore ? lesson.quizScore! : null;
  const total = hasTotal ? lesson.quizTotal! : null;
  const pct = score !== null && total !== null ? (score / total) * 100 : null;

  return {
    key: [name, date ?? '', raw].join('|'),
    name,
    date,
    raw: raw || undefined,
    diffDays: delta,
    done,
    explicitDone,
    score,
    total,
    pct,
    pointers: lesson.quizPointers?.trim() || undefined,
  };
}

export function collectUniqueQuizzes(
  lessons: SubjectLessonRecord[],
  todayISO: string,
): DedupedQuizRecord[] {
  const map = new Map<string, DedupedQuizRecord>();
  for (const lesson of lessons) {
    const q = getLessonQuiz(lesson, todayISO);
    if (!q) continue;
    const existing = map.get(q.key);
    if (existing) {
      existing.lessonIds.push(lesson.id);
      if (!existing.pointers && q.pointers) {
        existing.pointers = q.pointers;
      }
    } else {
      map.set(q.key, { ...q, lessonIds: [lesson.id] });
    }
  }
  return Array.from(map.values());
}

export function formatQuizBadge(q: Omit<DedupedQuizRecord, 'lessonIds'>): {
  text: string;
  tone: 'done' | 'soon' | 'past' | 'neutral';
} {
  const label = q.name || 'Quiz';
  if (q.score !== null) {
    return {
      text: `${label} · ${formatScoreNum(q.score)}${q.total ? `/${formatScoreNum(q.total)}` : ''}`,
      tone: 'done',
    };
  }
  if (q.done) {
    return { text: `✓ ${label} done`, tone: 'done' };
  }
  if (q.date && q.diffDays !== null) {
    const when =
      q.diffDays === 0
        ? 'Today'
        : q.diffDays === 1
          ? 'Tomorrow'
          : formatShortDate(q.date);
    return {
      text: `${label} · ${when}`,
      tone: q.diffDays < 0 ? 'past' : q.diffDays <= 3 ? 'soon' : 'neutral',
    };
  }
  return {
    text: q.raw ? `${label} · ${q.raw}` : label,
    tone: 'neutral',
  };
}

export function stripFrontmatter(raw: string): string {
  const normalized = raw.replace(/^\uFEFF/, '');
  const match = normalized.match(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/);
  if (match) {
    return normalized.slice(match[0].length).replace(/^\s+/, '');
  }
  return normalized.trimStart();
}

export function pickNextStudyLesson(
  lessons: SubjectLessonRecord[],
  todayISO: string,
): { lesson: SubjectLessonRecord; reason: string; verb: 'Resume' | 'Start' | 'Review' } | null {
  if (lessons.length === 0) return null;

  const upcomingQuizUndone = lessons
    .filter((l) => l.status !== 'done')
    .map((l) => ({ lesson: l, quiz: getLessonQuiz(l, todayISO) }))
    .filter(
      (entry): entry is { lesson: SubjectLessonRecord; quiz: NonNullable<ReturnType<typeof getLessonQuiz>> } =>
        Boolean(entry.quiz && !entry.quiz.done && entry.quiz.diffDays !== null && entry.quiz.diffDays >= 0),
    )
    .sort((a, b) => (a.quiz.diffDays ?? 999) - (b.quiz.diffDays ?? 999));

  if (upcomingQuizUndone.length > 0) {
    const { lesson, quiz } = upcomingQuizUndone[0];
    const when =
      quiz.diffDays === 0
        ? 'Quiz today'
        : quiz.diffDays === 1
          ? 'Quiz tomorrow'
          : `Quiz in ${quiz.diffDays}d`;
    return {
      lesson,
      reason: quiz.name ? `${quiz.name} · ${when}` : when,
      verb: lesson.status === 'ongoing' ? 'Resume' : 'Start',
    };
  }

  const firstOngoing = lessons.find((l) => l.status === 'ongoing');
  if (firstOngoing) {
    return {
      lesson: firstOngoing,
      reason: 'In progress',
      verb: 'Resume',
    };
  }

  const firstNotStarted = lessons.find((l) => l.status === 'not-started');
  if (firstNotStarted) {
    return {
      lesson: firstNotStarted,
      reason: 'Up next in syllabus',
      verb: 'Start',
    };
  }

  const shakyReview = lessons.find((l) => l.confidence === 'shaky');
  if (shakyReview) {
    return {
      lesson: shakyReview,
      reason: 'Marked shaky · quick refresher',
      verb: 'Review',
    };
  }

  return {
    lesson: lessons[0],
    reason: 'All lessons complete',
    verb: 'Review',
  };
}

export function buildSampleLessonMarkdown(
  meta: SubjectNoteMetadata,
  lesson: SubjectLessonRecord,
): string {
  const unitCode = `Unit ${lesson.unit}${lesson.subUnit ? `.${lesson.subUnit}` : ''}`;
  return `# ${lesson.topic}

> **Preview Mode:** In Obsidian, this pane renders the real Markdown body of \`${lesson.path}\` using native \`MarkdownRenderer\` (callouts, tables, math, images, and clickable wikilinks).

## Key Concepts
- Core principles and clinical relevance for **${meta.courseNumber} — ${unitCode}**.
- Focus on mechanism, normal ranges, and high-yield exceptions frequently tested in quizzes.
- Connect terminology back to prior unit foundations for faster recall.

## Quick Review Checklist
- [x] Read lecture outline and highlight key definitions
- [${lesson.status === 'done' ? 'x' : ' '}] Summarize core pathways in your own words
- [${lesson.confidence === 'solid' ? 'x' : ' '}] Complete practice questions without checking notes

## Summary Notes
1. Start by identifying the primary structure or concept introduced in **${lesson.topic}**.
2. Compare normal vs. altered states using side-by-side cues.
3. Flag any shaky items and tap **Open Note** above to edit directly inside Obsidian.
`;
}

export function buildSubjectTemplateMarkdown(courseCode = '', courseTitle = ''): string {
  const tag = courseCode
    ? courseCode.toLowerCase().replace(/[^a-z0-9]/g, '')
    : 'course';
  return `---
type: subject
course_number: ${courseCode}
course_title: ${courseTitle}
year: 1
semester: 1
units: 
instructor: 
room: 
color: orange
term: final
anki: true
show_scores: true
term_1: 
term_2: 
lesson_folder: 01 - BS Nursing/Lessons/1/${courseCode || 'COURSE CODE'}
projects: []
tags:
  - subject
cssclasses:
  - pocket-arcade-subject
image: 
---

\`\`\`subject
\`\`\`

## Tasks
\`\`\`tasks
not done
tags include #${tag}
sort by due
hide toolbar
hide backlink
hide edit button
hide created date
\`\`\`
`;
}
