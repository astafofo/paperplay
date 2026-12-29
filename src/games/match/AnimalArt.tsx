import type { ReactNode } from 'react';

export type AnimalId =
  | 'fox'
  | 'crane'
  | 'rabbit'
  | 'whale'
  | 'frog'
  | 'owl'
  | 'koi'
  | 'butterfly'
  | 'turtle'
  | 'elephant'
  | 'swan'
  | 'deer';

export interface AnimalDef {
  id: AnimalId;
  name: string;
  accent: string;
}

export const ANIMALS: AnimalDef[] = [
  { id: 'fox', name: 'Fox', accent: '#ED806D' },
  { id: 'crane', name: 'Crane', accent: '#EBCB77' },
  { id: 'rabbit', name: 'Rabbit', accent: '#8CAAC8' },
  { id: 'whale', name: 'Whale', accent: '#8CAAC8' },
  { id: 'frog', name: 'Frog', accent: '#8FAF98' },
  { id: 'owl', name: 'Owl', accent: '#EBCB77' },
  { id: 'koi', name: 'Koi', accent: '#ED806D' },
  { id: 'butterfly', name: 'Butterfly', accent: '#ED806D' },
  { id: 'turtle', name: 'Turtle', accent: '#8FAF98' },
  { id: 'elephant', name: 'Elephant', accent: '#8CAAC8' },
  { id: 'swan', name: 'Swan', accent: '#F5EFE4' },
  { id: 'deer', name: 'Deer', accent: '#EBCB77' },
];

const INK = '#292724';
const CREAM = '#FFF9EE';
const PAPER = '#F5EFE4';
const CORAL = '#ED806D';
const CORAL_D = '#C25C4A';
const CORAL_L = '#F7B9AC';
const HONEY = '#EBCB77';
const HONEY_D = '#B4923F';
const SAGE = '#8FAF98';
const SAGE_D = '#5C7D67';
const SAGE_L = '#C6D8C7';
const SKY = '#8CAAC8';
const SKY_D = '#5C7E9F';
const SKY_L = '#CCDCEB';

function Glyph({ children }: { children: ReactNode }) {
  return (
    <g stroke={INK} strokeWidth="2.1" strokeLinejoin="round" strokeLinecap="round">
      {children}
    </g>
  );
}

function Fox() {
  return (
    <Glyph>
      <polygon points="18,50 10,16 34,38" fill={CORAL} />
      <polygon points="20,44 16,26 30,38" fill={CORAL_D} opacity="0.45" strokeWidth="1.2" />
      <polygon points="44,36 66,12 78,42" fill={CORAL} />
      <polygon points="52,36 65,21 71,38" fill={CREAM} opacity="0.8" strokeWidth="1.2" />
      <polygon points="16,48 42,34 74,44 86,62 62,84 42,94 22,76" fill={CORAL_L} />
      <polygon points="42,34 52,66 42,94 62,84 86,62 74,44" fill={CREAM} />
      <polygon points="36,86 58,82 62,94 42,98" fill={CREAM} strokeWidth="1.8" />
      <polygon points="42,66 50,71 42,78 35,71" fill={INK} strokeWidth="1.2" />
      <polygon points="27,55 34,58 28,62" fill={INK} strokeWidth="1.1" />
      <polygon points="65,55 72,52 71,60" fill={INK} strokeWidth="1.1" />
      <path d="M26 82 L34 92 L42 94" fill="none" opacity="0.35" strokeWidth="1.3" />
      <path d="M42 34 L44 64 L86 62" fill="none" opacity="0.28" strokeWidth="1.3" />
    </Glyph>
  );
}

function Crane() {
  return (
    <Glyph>
      <polygon points="42,58 64,12 74,60 58,78" fill={HONEY} />
      <polygon points="48,48 64,12 68,52" fill={CREAM} opacity="0.55" strokeWidth="1.2" />
      <polygon points="52,60 90,38 84,56 60,74" fill={CORAL_D} />
      <polygon points="24,70 42,50 68,60 58,84 38,88" fill={CORAL} />
      <polygon points="24,70 12,46 4,40 16,42 30,62" fill={CORAL_L} />
      <polygon points="12,46 2,38 10,48" fill={HONEY} />
      <path d="M12 46 L8 42 L2 38" fill="none" strokeWidth="2.2" />
      <polygon points="56,60 78,56 70,86 52,82" fill={CREAM} />
      <path d="M58 62 L64 82" fill="none" opacity="0.3" strokeWidth="1.3" />
      <path d="M42 50 L58 62 L68 60" fill="none" opacity="0.3" strokeWidth="1.3" />
      <circle cx="13" cy="44" r="1.5" fill={INK} stroke="none" />
    </Glyph>
  );
}

function Rabbit() {
  return (
    <Glyph>
      <polygon points="32,46 26,10 44,36" fill={CREAM} />
      <polygon points="33,40 30,20 40,35" fill={CORAL_L} strokeWidth="1.2" />
      <polygon points="56,36 70,8 74,46" fill={CREAM} />
      <polygon points="61,36 68,19 70,40" fill={CORAL_L} strokeWidth="1.2" />
      <polygon points="28,48 48,36 70,48 78,68 62,80 44,92 24,76 20,60" fill={CREAM} />
      <polygon points="58,72 84,68 86,86 66,94 50,86" fill={SAGE_L} />
      <polygon points="80,66 92,62 94,74 84,78" fill={CREAM} />
      <polygon points="30,60 37,62 32,66" fill={INK} strokeWidth="1.1" />
      <polygon points="57,58 64,56 62,63" fill={INK} strokeWidth="1.1" />
      <polygon points="44,68 49,66 51,72 45,74" fill={CORAL} strokeWidth="1.4" />
      <path d="M45 74 L45 79 M45 77 L41 80 M45 77 L49 80" fill="none" strokeWidth="1.5" />
      <path d="M48 36 L56 68 L78 68" fill="none" opacity="0.28" strokeWidth="1.3" />
      <path d="M68 82 L76 80" fill="none" opacity="0.35" strokeWidth="1.3" />
    </Glyph>
  );
}

function Whale() {
  return (
    <Glyph>
      <polygon points="16,60 34,32 68,28 86,48 66,72 34,74" fill={SKY} />
      <polygon points="34,74 66,72 86,48 76,64 46,84 26,82" fill={CREAM} />
      <polygon points="34,32 68,28 74,44 44,48" fill={SKY_L} opacity="0.8" strokeWidth="1.3" />
      <polygon points="16,60 4,42 10,58 2,72 16,66" fill={SKY_D} />
      <polygon points="48,72 58,88 64,72" fill={SKY_D} />
      <circle cx="72" cy="49" r="2.3" fill={INK} stroke="none" />
      <path d="M62 60 Q68 65 76 59" fill="none" strokeWidth="1.7" />
      <path d="M42 28 C 38 18, 32 18, 30 12 M42 28 C 44 16, 50 14, 52 10" fill="none" stroke={SKY_D} strokeWidth="2.2" />
      <path d="M34 32 L46 52 L86 48" fill="none" opacity="0.25" strokeWidth="1.3" />
    </Glyph>
  );
}

function Frog() {
  return (
    <Glyph>
      <polygon points="34,44 20,74 34,88 50,72" fill={SAGE_D} />
      <polygon points="66,44 80,74 66,88 50,72" fill={SAGE_D} />
      <polygon points="24,48 34,26 66,26 76,48 66,76 34,76" fill={SAGE} />
      <polygon points="34,26 50,16 66,26 62,46 38,46" fill={SAGE_L} />
      <circle cx="37" cy="26" r="9" fill={CREAM} />
      <circle cx="63" cy="26" r="9" fill={CREAM} />
      <circle cx="37" cy="27" r="3.4" fill={INK} stroke="none" />
      <circle cx="63" cy="27" r="3.4" fill={INK} stroke="none" />
      <path d="M36 56 Q50 68 64 56" fill="none" strokeWidth="2" />
      <polygon points="50,46 44,64 56,64" fill={SAGE_L} opacity="0.7" strokeWidth="1.2" />
      <path d="M24 82 L16 88 M76 82 L84 88" fill="none" opacity="0.35" strokeWidth="1.4" />
      <path d="M34 76 L50 72 L66 76" fill="none" opacity="0.3" strokeWidth="1.3" />
    </Glyph>
  );
}

function Owl() {
  return (
    <Glyph>
      <polygon points="28,30 20,10 38,22" fill={HONEY_D} />
      <polygon points="62,22 80,10 72,30" fill={HONEY_D} />
      <polygon points="24,38 50,16 76,38 82,64 64,88 36,88 18,64" fill={HONEY} />
      <polygon points="50,16 76,38 82,64 64,88 50,88" fill={CORAL} opacity="0.32" strokeWidth="1.2" />
      <circle cx="37" cy="46" r="13" fill={CREAM} />
      <circle cx="63" cy="46" r="13" fill={CREAM} />
      <circle cx="38" cy="47" r="5" fill={INK} stroke="none" />
      <circle cx="62" cy="47" r="5" fill={INK} stroke="none" />
      <circle cx="39.5" cy="45.5" r="1.5" fill={CREAM} stroke="none" />
      <circle cx="63.5" cy="45.5" r="1.5" fill={CREAM} stroke="none" />
      <polygon points="50,54 58,64 50,72 42,64" fill={CORAL_D} />
      <path d="M42 78 Q50 84 58 78 M38 84 Q50 90 62 84" fill="none" strokeWidth="1.7" opacity="0.55" />
      <path d="M26 62 L16 72 M74 62 L84 72" fill="none" strokeWidth="2" />
      <path d="M50 16 L50 40" fill="none" opacity="0.25" strokeWidth="1.2" />
    </Glyph>
  );
}

function Koi() {
  return (
    <Glyph>
      <polygon points="20,52 38,30 72,34 86,52 70,70 38,72" fill={CREAM} />
      <polygon points="20,52 4,32 12,52 4,72 22,62" fill={CORAL} />
      <polygon points="20,52 4,32 12,52" fill={CORAL_D} opacity="0.5" strokeWidth="1.2" />
      <polygon points="42,32 54,24 60,34" fill={CORAL} />
      <polygon points="40,70 50,82 58,69" fill={CORAL} />
      <polygon points="40,34 54,36 50,50 36,48" fill={CORAL} />
      <polygon points="64,58 78,64 72,48" fill={CORAL} />
      <circle cx="77" cy="47" r="2.4" fill={INK} stroke="none" />
      <path d="M66 58 Q72 62 80 56" fill="none" strokeWidth="1.7" />
      <path d="M28 52 L42 44 M28 52 L42 60" fill="none" opacity="0.35" strokeWidth="1.3" />
      <path d="M66 34 L86 52" fill="none" opacity="0.25" strokeWidth="1.2" />
    </Glyph>
  );
}

function Butterfly() {
  return (
    <Glyph>
      <polygon points="48,48 14,22 20,48 48,56" fill={CORAL} />
      <polygon points="52,48 86,22 80,48 52,56" fill={HONEY} />
      <polygon points="48,56 22,68 32,86 48,64" fill={HONEY} />
      <polygon points="52,56 78,68 68,86 52,64" fill={CORAL} />
      <polygon points="48,48 36,34 44,52" fill={CORAL_L} opacity="0.8" strokeWidth="1.2" />
      <polygon points="52,48 64,34 56,52" fill={CREAM} opacity="0.6" strokeWidth="1.2" />
      <ellipse cx="50" cy="54" rx="4.5" ry="17" fill={INK} />
      <circle cx="50" cy="34" r="5" fill={INK} />
      <path d="M48 30 C 44 20, 38 18, 36 14 M52 30 C 56 20, 62 18, 64 14" fill="none" strokeWidth="1.8" />
      <circle cx="36" cy="13" r="2" fill={INK} stroke="none" />
      <circle cx="64" cy="13" r="2" fill={INK} stroke="none" />
      <circle cx="32" cy="40" r="4" fill={CREAM} opacity="0.65" stroke="none" />
      <circle cx="68" cy="40" r="4" fill={CREAM} opacity="0.65" stroke="none" />
    </Glyph>
  );
}

function Turtle() {
  return (
    <Glyph>
      <polygon points="28,64 38,36 66,34 78,60 54,80" fill={SAGE} />
      <polygon points="38,36 52,28 66,34 52,48" fill={SAGE_L} />
      <polygon points="28,64 52,48 54,80" fill={SAGE_D} opacity="0.75" />
      <polygon points="52,48 78,60 54,80" fill={SAGE_D} opacity="0.4" />
      <polygon points="78,60 86,42 94,48 90,64 82,68" fill={SAGE_L} />
      <circle cx="90" cy="50" r="1.7" fill={INK} stroke="none" />
      <polygon points="28,64 18,82 26,86 34,72" fill={SAGE_D} />
      <polygon points="46,78 44,94 54,94 54,80" fill={SAGE_D} />
      <polygon points="68,72 72,88 80,86 76,66" fill={SAGE_D} />
      <polygon points="26,48 14,42 16,54 28,56" fill={SAGE} />
      <path d="M38 36 L52 48 L28 64 M52 48 L78 60 M66 34 L52 48" fill="none" opacity="0.32" strokeWidth="1.2" />
    </Glyph>
  );
}

function Elephant() {
  return (
    <Glyph>
      <polygon points="24,46 40,28 72,30 84,46 80,72 66,84 38,84 22,68" fill={SKY} />
      <polygon points="60,76 66,96 76,96 76,74" fill={SKY_D} />
      <polygon points="30,78 34,96 44,96 44,80" fill={SKY_D} />
      <polygon points="46,48 62,30 74,42 72,64 56,72 44,62" fill={SKY_L} />
      <polygon points="72,46 86,42 92,54 90,72 82,86 72,84 78,72 78,58" fill={SKY_D} />
      <polygon points="84,68 94,74 90,79 82,74" fill={CREAM} />
      <polygon points="87,66 98,73 92,80 85,76" fill={CREAM} strokeWidth="1.8" />
      <circle cx="80" cy="52" r="2.2" fill={INK} stroke="none" />
      <path d="M40 30 L48 44 L72 44" fill="none" opacity="0.3" strokeWidth="1.2" />
      <path d="M58 54 L68 60 L60 68" fill="none" opacity="0.3" strokeWidth="1.2" />
    </Glyph>
  );
}

function Swan() {
  return (
    <Glyph>
      <polygon points="30,66 46,40 78,48 86,68 62,82 38,80" fill={CREAM} />
      <polygon points="44,42 54,22 62,20 66,34 58,56" fill={CREAM} />
      <polygon points="38,64 62,54 76,66 58,78" fill={PAPER} />
      <polygon points="62,22 74,26 64,32" fill={CORAL} />
      <circle cx="59" cy="26" r="1.8" fill={INK} stroke="none" />
      <polygon points="30,66 16,58 22,72 36,76" fill={CREAM} />
      <path d="M48 46 L58 56 L86 68" fill="none" opacity="0.3" strokeWidth="1.3" />
      <path d="M24 84 Q40 80 52 85 M56 86 Q72 82 90 86" fill="none" stroke={SKY_D} strokeWidth="2.1" />
    </Glyph>
  );
}

function Deer() {
  return (
    <Glyph>
      <path d="M36 34 L28 14 M32 24 L22 20 M28 16 L34 8 M64 34 L72 14 M68 24 L78 20 M72 16 L66 8" fill="none" stroke={HONEY_D} strokeWidth="3.2" />
      <polygon points="20,48 28,34 36,48 28,62" fill={HONEY} />
      <polygon points="64,48 74,34 82,48 74,62" fill={HONEY} />
      <polygon points="30,46 42,28 62,28 74,46 80,66 62,88 50,96 36,88 20,66" fill={CREAM} />
      <polygon points="50,34 62,28 74,46 80,66 62,88 50,96 54,64" fill={CORAL_L} opacity="0.65" />
      <polygon points="50,72 58,78 50,86 42,78" fill={INK} strokeWidth="1.3" />
      <polygon points="34,52 42,55 36,60" fill={INK} strokeWidth="1.1" />
      <polygon points="62,55 70,52 68,60" fill={INK} strokeWidth="1.1" />
      <circle cx="29" cy="49" r="3" fill={CREAM} strokeWidth="1.5" />
      <circle cx="72" cy="49" r="3" fill={CREAM} strokeWidth="1.5" />
      <path d="M50 34 L50 64 L74 46" fill="none" opacity="0.28" strokeWidth="1.3" />
      <path d="M38 40 l6 -4 M62 36 l6 4" fill="none" stroke={CORAL} strokeWidth="1.8" opacity="0.7" />
    </Glyph>
  );
}

const GLYPHS: Record<AnimalId, () => ReactNode> = {
  fox: Fox,
  crane: Crane,
  rabbit: Rabbit,
  whale: Whale,
  frog: Frog,
  owl: Owl,
  koi: Koi,
  butterfly: Butterfly,
  turtle: Turtle,
  elephant: Elephant,
  swan: Swan,
  deer: Deer,
};

export function AnimalGlyph({ id, className = '' }: { id: AnimalId; className?: string }) {
  const GlyphComponent = GLYPHS[id];
  return (
    <svg className={`animal-glyph ${className}`.trim()} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <GlyphComponent />
    </svg>
  );
}
