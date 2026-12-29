import type { GameId } from '../games/catalog';

const C = {
  ink: '#292724',
  paper: '#F5EFE4',
  white: '#FFFDF8',
  paperDeep: '#E7DBC8',
  coral: '#ED806D',
  coralDeep: '#C25C4A',
  coralLight: '#F7B9AC',
  sage: '#8FAF98',
  sageDeep: '#5C7D67',
  sageLight: '#C6D8C7',
  sky: '#8CAAC8',
  skyDeep: '#5C7E9F',
  skyLight: '#CCDCEB',
  honey: '#EBCB77',
  honeyDeep: '#B4923F',
  honeyLight: '#F6E5B8',
  night: '#2F3A4A',
};

const LABELS: Record<GameId, string> = {
  match: 'Fanned origami animal cards on a coral table',
  blocks: 'Cut-paper blocks fitted onto a sheet of graph paper',
  dash: 'A folded fox leaping across a dusk valley of paper ridges',
  flight: 'A dart-shaped paper plane soaring past islands and stars',
  maze: 'A creased paper maze with stars and a coral exit flag',
  stack: 'A leaning tower of paper books, parcels and envelopes beneath a crane',
  chess: 'Origami kings and knights on a folded checkerboard',
  golf: 'A tabletop paper golf green with a pond, sand trap and coral flag',
};

function MiniCrane({ x, y, s = 1, a = C.coral, b = C.white }: { x: number; y: number; s?: number; a?: string; b?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} stroke={C.ink} strokeWidth={1.8 / s} strokeLinejoin="round">
      <polygon points="-16,8 0,-8 22,10 4,18" fill={a} />
      <polygon points="-4,-6 8,-30 24,4 12,10" fill={b} />
      <polygon points="-16,8 -32,-8 -38,-4 -24,10 -8,16" fill={a} />
      <polygon points="-32,-8 -44,-12 -36,-2" fill={C.honey} />
      <polygon points="22,10 38,2 32,16 12,18" fill={C.coralDeep} />
      <path d="M0 -8 L12 10 M-4 -6 L8 -28" fill="none" opacity="0.35" strokeWidth={1.2 / s} />
    </g>
  );
}

function MatchArt() {
  return (
    <>
      <rect width="400" height="260" fill={C.coral} />
      <circle cx="322" cy="62" r="54" fill={C.honey} opacity="0.92" />
      <circle cx="322" cy="62" r="66" fill="none" stroke={C.ink} strokeOpacity="0.18" strokeDasharray="3 7" />
      <polygon points="0,208 400,178 400,260 0,260" fill={C.coralDeep} opacity="0.55" />
      <polygon points="0,224 400,198 400,260 0,260" fill={C.ink} opacity="0.18" />
      <path d="M18 84 L66 44 L92 76 L52 102 Z" fill={C.coralLight} opacity="0.7" />
      <path d="M334 200 L368 178 L386 208 L352 224 Z" fill={C.honeyLight} opacity="0.66" />

      {/* Face-down middle card */}
      <g transform="rotate(-2 206 138)">
        <rect x="151" y="72" width="110" height="142" rx="7" fill={C.ink} opacity="0.18" transform="translate(4 6)" />
        <rect x="151" y="72" width="110" height="142" rx="7" fill={C.coralDeep} stroke={C.ink} strokeWidth="2.2" />
        <rect x="159" y="80" width="94" height="126" rx="3" fill="none" stroke={C.honeyLight} strokeWidth="1.6" strokeDasharray="5 4" />
        <path d="M161 124 L206 82 L251 124 L206 166 Z" fill={C.honey} stroke={C.ink} strokeWidth="1.6" />
        <path d="M161 198 L206 166 L251 198" fill="none" stroke={C.coralLight} strokeWidth="2" />
        <circle cx="206" cy="124" r="9" fill={C.coral} stroke={C.ink} strokeWidth="1.5" />
      </g>

      {/* Left card: fox */}
      <g transform="rotate(-11 110 138)">
        <rect x="54" y="64" width="108" height="144" rx="7" fill={C.ink} opacity="0.2" transform="translate(4 6)" />
        <rect x="54" y="64" width="108" height="144" rx="7" fill={C.white} stroke={C.ink} strokeWidth="2.3" />
        <rect x="62" y="72" width="92" height="128" rx="3" fill="none" stroke={C.coral} strokeWidth="1.5" strokeDasharray="4 4" />
        <g transform="translate(72 90)">
          <polygon points="6,40 2,6 28,28" fill={C.sageLight} stroke={C.ink} strokeWidth="1.8" strokeLinejoin="round" />
          <polygon points="28,26 52,2 62,36" fill={C.coral} stroke={C.ink} strokeWidth="1.8" strokeLinejoin="round" />
          <polygon points="4,38 36,22 68,40 58,68 32,80 8,62" fill={C.coralLight} stroke={C.ink} strokeWidth="1.8" strokeLinejoin="round" />
          <polygon points="36,22 44,56 32,80 68,40 58,68" fill={C.white} opacity="0.55" />
          <path d="M14 48 L21 51 L15 54 Z M50 46 L57 42 L57 50 Z" fill={C.ink} stroke="none" />
          <polygon points="32,58 38,55 42,62 34,67" fill={C.ink} stroke="none" />
          <path d="M22 58 L36 68 L54 58" fill="none" stroke={C.ink} strokeWidth="1.4" />
        </g>
        <rect x="72" y="186" width="52" height="4" rx="2" fill={C.ink} opacity="0.7" />
        <rect x="72" y="196" width="32" height="3" rx="1.5" fill={C.ink} opacity="0.3" />
      </g>

      {/* Right card: crane */}
      <g transform="rotate(9 298 136)">
        <rect x="242" y="62" width="108" height="144" rx="7" fill={C.ink} opacity="0.2" transform="translate(4 6)" />
        <rect x="242" y="62" width="108" height="144" rx="7" fill={C.white} stroke={C.ink} strokeWidth="2.3" />
        <rect x="250" y="70" width="92" height="128" rx="3" fill="none" stroke={C.sky} strokeWidth="1.5" strokeDasharray="4 4" />
        <MiniCrane x={296} y={130} s={1.55} a={C.coral} b={C.honey} />
        <rect x="262" y="186" width="52" height="4" rx="2" fill={C.ink} opacity="0.7" />
        <rect x="262" y="196" width="32" height="3" rx="1.5" fill={C.ink} opacity="0.3" />
        <polygon points="322,48 348,52 342,78 318,72" fill={C.honey} opacity="0.92" />
      </g>

      {/* Pair stamp */}
      <g transform="rotate(9 344 160)">
        <circle cx="344" cy="160" r="26" fill={C.sageLight} stroke={C.ink} strokeWidth="2" />
        <circle cx="344" cy="160" r="20" fill="none" stroke={C.ink} strokeWidth="1" strokeDasharray="3 3" />
        <path d="M334 161 l7 7 13 -15" fill="none" stroke={C.ink} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <polygon points="42,196 58,188 64,206 46,212" fill={C.honey} />
    </>
  );
}

const BLOCK_CELLS: Array<[number, number, string]> = [
  [1, 4, C.coral], [2, 4, C.coral], [3, 4, C.coral], [3, 3, C.coral],
  [5, 4, C.honey], [6, 4, C.honey], [5, 3, C.honey], [6, 3, C.honey],
  [0, 3, C.sageDeep], [0, 2, C.sageDeep], [1, 2, C.sageDeep], [1, 1, C.sageDeep],
  [5, 1, C.skyDeep], [6, 1, C.skyDeep], [7, 1, C.skyDeep], [7, 2, C.skyDeep], [6, 2, C.skyDeep],
  [2, 0, C.coralDeep], [3, 0, C.coralDeep], [3, 1, C.coralDeep], [4, 1, C.coralDeep],
];

function BlocksArt() {
  const cells: Array<[number, number]> = [];
  for (let r = 0; r < 6; r += 1) for (let c = 0; c < 8; c += 1) cells.push([c, r]);
  return (
    <>
      <rect width="400" height="260" fill={C.sky} />
      <polygon points="0,0 400,0 400,72 0,126" fill={C.skyDeep} opacity="0.42" />
      <circle cx="62" cy="56" r="38" fill={C.honeyLight} opacity="0.8" />
      <polygon points="0,226 400,190 400,260 0,260" fill={C.skyDeep} opacity="0.55" />

      {/* Loose paper pieces */}
      <g transform="rotate(-16 62 172)">
        <rect x="38" y="154" width="48" height="40" rx="4" fill={C.honey} stroke={C.ink} strokeWidth="2" />
        <path d="M38 154 L62 164 L86 154" fill="none" stroke={C.ink} strokeOpacity="0.35" strokeWidth="1.4" />
      </g>
      <g transform="rotate(14 346 72)">
        <rect x="326" y="42" width="40" height="60" rx="4" fill={C.coral} stroke={C.ink} strokeWidth="2" />
        <path d="M326 42 L346 58 L366 42" fill="none" stroke={C.ink} strokeOpacity="0.35" strokeWidth="1.4" />
      </g>

      {/* Graph paper sheet */}
      <g transform="rotate(-4 200 132)">
        <rect x="54" y="34" width="296" height="204" rx="5" fill={C.ink} opacity="0.2" transform="translate(5 7)" />
        <rect x="54" y="34" width="296" height="204" rx="5" fill={C.white} stroke={C.ink} strokeWidth="2.4" />
        <polygon points="316,34 350,34 350,66" fill={C.honey} stroke={C.ink} strokeWidth="2" strokeLinejoin="round" />
        <polygon points="316,34 316,66 350,66" fill={C.paperDeep} stroke={C.ink} strokeOpacity="0.35" strokeWidth="1.3" />
        <g stroke={C.sky} strokeOpacity="0.35" strokeWidth="1">
          {Array.from({ length: 9 }, (_, i) => (
            <line key={`v${i}`} x1={68 + i * 32} y1="48" x2={68 + i * 32} y2="240" />
          ))}
          {Array.from({ length: 7 }, (_, i) => (
            <line key={`h${i}`} x1="68" y1={48 + i * 32} x2="324" y2={48 + i * 32} />
          ))}
        </g>
        {cells.map(([c, r]) => (
          <rect key={`${c}-${r}`} x={69.5 + c * 32} y={49.5 + r * 32} width="29" height="29" rx="4" fill="none" stroke={C.ink} strokeOpacity="0.09" />
        ))}
        {BLOCK_CELLS.map(([c, r, color], i) => (
          <g key={i}>
            <rect x={71 + c * 32} y={51 + r * 32} width="26" height="26" rx="4.5" fill={color} stroke={C.ink} strokeWidth="1.5" />
            <path d={`M${74 + c * 32} ${54 + r * 32} L${91 + c * 32} ${54 + r * 32}`} stroke={C.white} strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" />
          </g>
        ))}
        {/* Sweep strip on row 4 */}
        <rect x="64" y="177" width="272" height="24" rx="4" fill={C.white} opacity="0.5" />
      </g>

      {/* Sweep burst */}
      <g stroke={C.white} strokeWidth="2.5" strokeLinecap="round" opacity="0.9">
        <path d="M104 232 L84 247" />
        <path d="M142 236 L132 252" />
        <path d="M300 208 L323 215" />
        <path d="M288 220 L307 236" />
      </g>
      <polygon points="22,82 52,66 58,92 34,100" fill={C.coralLight} stroke={C.ink} strokeWidth="1.6" strokeLinejoin="round" />
      <polygon points="358,166 380,156 386,178 364,184" fill={C.sageLight} stroke={C.ink} strokeWidth="1.6" strokeLinejoin="round" />
    </>
  );
}

function DashArt() {
  return (
    <>
      <rect width="400" height="260" fill="#7D9BB6" />
      <rect y="138" width="400" height="122" fill={C.honey} opacity="0.9" />
      <circle cx="306" cy="126" r="58" fill={C.coral} />
      <circle cx="306" cy="126" r="72" fill="none" stroke={C.ink} strokeOpacity="0.16" strokeDasharray="3 8" />
      <polygon points="222,138 260,122 300,138" fill={C.white} opacity="0.4" />
      <polygon points="48,70 86,48 118,66 146,50 170,72 136,88 82,92 46,86" fill={C.white} opacity="0.62" />

      {/* Far folded ridge */}
      <polygon points="0,190 74,122 146,178 228,112 312,180 372,142 400,168 400,260 0,260" fill={C.skyLight} />
      <polygon points="74,122 146,178 102,190 44,166" fill={C.sky} opacity="0.5" />
      <polygon points="228,112 312,180 260,190 198,162" fill={C.sky} opacity="0.45" />
      {/* Mid ridge */}
      <polygon points="0,210 64,168 140,214 206,174 290,222 352,186 400,216 400,260 0,260" fill={C.sage} />
      <polygon points="64,168 140,214 100,222 36,198" fill={C.sageDeep} opacity="0.45" />
      <polygon points="206,174 290,222 244,230 188,206" fill={C.sageDeep} opacity="0.4" />
      {/* Ground paper strip */}
      <polygon points="0,226 400,212 400,260 0,260" fill={C.paper} />
      <polygon points="0,242 400,230 400,260 0,260" fill={C.paperDeep} />
      <path d="M0 226 L400 212" stroke={C.ink} strokeWidth="2" />

      {/* Speed lines */}
      <g stroke={C.white} strokeWidth="2.5" strokeLinecap="round" opacity="0.75">
        <path d="M38 160 L92 158" />
        <path d="M18 176 L70 174" />
        <path d="M58 196 L100 194" />
      </g>

      {/* Rock obstacle */}
      <g>
        <polygon points="276,236 286,196 312,184 338,204 346,234" fill={C.ink} opacity="0.18" transform="translate(4 4)" />
        <polygon points="276,232 286,196 312,184 330,206 318,232" fill={C.sky} stroke={C.ink} strokeWidth="2" strokeLinejoin="round" />
        <polygon points="312,184 330,206 318,232 344,232 338,202" fill={C.skyDeep} stroke={C.ink} strokeWidth="2" strokeLinejoin="round" />
        <path d="M290 200 L312 214 L330 206" fill="none" stroke={C.ink} strokeOpacity="0.3" strokeWidth="1.3" />
      </g>
      {/* Folded fern */}
      <g stroke={C.ink} strokeWidth="1.8" strokeLinejoin="round">
        <polygon points="350,230 360,188 372,208 386,196 380,232" fill={C.sageDeep} />
        <polygon points="360,188 372,208 362,212" fill={C.sageLight} />
      </g>

      {/* Jumping fox */}
      <g transform="translate(150 154) rotate(-6)">
        <ellipse cx="12" cy="64" rx="52" ry="8" fill={C.ink} opacity="0.15" />
        {/* Tail */}
        <polygon points="-40,22 -92,-8 -88,16 -54,40 -28,38" fill={C.coral} stroke={C.ink} strokeWidth="2.2" strokeLinejoin="round" />
        <polygon points="-92,-8 -102,6 -82,12 -88,16" fill={C.white} stroke={C.ink} strokeWidth="1.8" strokeLinejoin="round" />
        {/* Back/body */}
        <polygon points="-34,14 -4,-8 36,10 26,44 -20,48" fill={C.coral} stroke={C.ink} strokeWidth="2.2" strokeLinejoin="round" />
        {/* Hind legs stretched */}
        <polygon points="26,40 58,52 44,64 18,50" fill={C.coralDeep} stroke={C.ink} strokeWidth="2" strokeLinejoin="round" />
        <polygon points="-8,44 22,46 10,66 -10,60" fill={C.coralDeep} stroke={C.ink} strokeWidth="2" strokeLinejoin="round" />
        <polygon points="10,60 -10,60 -2,54 6,56" fill={C.white} stroke={C.ink} strokeWidth="1.6" strokeLinejoin="round" />
        {/* Front legs */}
        <polygon points="-36,22 -62,36 -46,46 -22,34" fill={C.coral} stroke={C.ink} strokeWidth="2" strokeLinejoin="round" />
        <polygon points="-18,34 -38,56 -22,62 -2,42" fill={C.coralDeep} stroke={C.ink} strokeWidth="2" strokeLinejoin="round" />
        {/* Ears */}
        <polygon points="-50,-4 -62,-40 -34,-22" fill={C.coral} stroke={C.ink} strokeWidth="2" strokeLinejoin="round" />
        <polygon points="-30,-24 -8,-46 0,-16" fill={C.coral} stroke={C.ink} strokeWidth="2" strokeLinejoin="round" />
        <polygon points="-33,-22 -16,-36 -10,-16" fill={C.white} opacity="0.7" />
        {/* Head */}
        <polygon points="-62,-18 -34,-28 -2,-12 -12,12 -42,20 -62,4" fill={C.coral} stroke={C.ink} strokeWidth="2.2" strokeLinejoin="round" />
        <polygon points="-62,4 -42,20 -12,12 -28,24 -56,18" fill={C.white} stroke={C.ink} strokeWidth="1.8" strokeLinejoin="round" />
        <polygon points="-42,24 -34,34 -26,22 -34,18" fill={C.white} stroke={C.ink} strokeWidth="1.8" strokeLinejoin="round" />
        <polygon points="-56,2 -45,5 -52,10" fill={C.ink} />
        <polygon points="-26,-12 -17,-14 -22,-6" fill={C.ink} />
        <path d="M-34 -28 L-34 12" fill="none" stroke={C.ink} strokeOpacity="0.25" strokeWidth="1.2" />
      </g>

      {/* Cranes collectibles */}
      <MiniCrane x={226} y={92} s={0.85} a={C.honeyLight} b={C.white} />
      <MiniCrane x={124} y={82} s={0.62} a={C.coralLight} b={C.white} />
      <g transform="translate(342 92) scale(0.9)">
        <polygon points="0,-14 4,-4 14,-4 6,3 9,13 0,7 -9,13 -6,3 -14,-4 -4,-4" fill={C.honeyLight} stroke={C.ink} strokeWidth="1.8" strokeLinejoin="round" />
      </g>
    </>
  );
}

function CloudCut({ x, y, s = 1, tone = C.white, shade = C.skyLight }: { x: number; y: number; s?: number; tone?: string; shade?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} stroke={C.ink} strokeOpacity="0.28" strokeWidth="1.4" strokeLinejoin="round">
      <polygon points="-54,18 -36,-8 -8,-2 12,-24 44,-8 58,14 24,28 -24,28" fill={tone} />
      <polygon points="-36,-8 -8,-2 -16,16 -44,14" fill={shade} />
      <polygon points="12,-24 44,-8 24,10 2,0" fill={shade} opacity="0.75" />
    </g>
  );
}

function FlightArt() {
  return (
    <>
      <rect width="400" height="260" fill="#9FBBD4" />
      <polygon points="0,0 400,0 400,86 0,126" fill={C.sky} opacity="0.55" />
      <rect y="182" width="400" height="78" fill={C.skyLight} opacity="0.7" />
      <circle cx="338" cy="48" r="34" fill={C.honey} />
      <circle cx="338" cy="48" r="46" fill="none" stroke={C.white} strokeOpacity="0.5" strokeDasharray="2 7" />

      <CloudCut x={86} y={64} s={0.9} tone={C.white} shade={C.skyLight} />
      <CloudCut x={322} y={206} s={1.05} tone={C.paper} shade={C.skyLight} />
      <CloudCut x={48} y={216} s={0.7} tone={C.white} shade={C.skyLight} />

      {/* Floating island top right */}
      <g>
        <polygon points="258,102 292,78 342,84 372,112 332,128 280,122" fill={C.sage} stroke={C.ink} strokeWidth="2.1" strokeLinejoin="round" />
        <polygon points="280,122 332,128 356,174 314,198 286,150" fill={C.sageDeep} stroke={C.ink} strokeWidth="2.1" strokeLinejoin="round" />
        <polygon points="332,128 372,112 356,174" fill="#49654F" stroke={C.ink} strokeWidth="2" strokeLinejoin="round" />
        <polygon points="292,78 310,58 322,82 340,62 342,84 314,90" fill={C.sageLight} stroke={C.ink} strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M282 122 L332 128 L356 174" fill="none" stroke={C.ink} strokeOpacity="0.3" strokeWidth="1.2" />
        <path d="M370 66 L380 78 L370 90 L360 78 Z" fill={C.coral} stroke={C.ink} strokeWidth="1.5" transform="rotate(8 370 78)" />
      </g>

      {/* Small floating island left */}
      <g>
        <polygon points="34,146 68,128 112,136 132,158 94,170 52,164" fill={C.sageLight} stroke={C.ink} strokeWidth="2" strokeLinejoin="round" />
        <polygon points="52,164 94,170 122,204 86,214 62,184" fill={C.sage} stroke={C.ink} strokeWidth="2" strokeLinejoin="round" />
        <polygon points="94,170 132,158 122,204" fill={C.sageDeep} stroke={C.ink} strokeWidth="2" strokeLinejoin="round" />
        <polygon points="70,130 82,112 92,132 104,116 110,136 88,142" fill={C.sageDeep} stroke={C.ink} strokeWidth="1.7" strokeLinejoin="round" />
      </g>

      {/* Star trail */}
      <g fill={C.honey} stroke={C.ink} strokeWidth="1.7" strokeLinejoin="round">
        <path d="M192 72 l4 10 11 1 -8 7 2 11 -9 -6 -10 6 3 -11 -8 -7 11 -1z" />
        <path d="M256 154 l3 8 9 1 -7 5 2 9 -7 -5 -8 5 2 -9 -6 -5 8 -1z" />
        <path d="M298 208 l3 7 8 1 -6 5 2 8 -7 -5 -7 5 2 -8 -6 -5 8 -1z" />
        <path d="M152 30 l2 6 7 1 -5 4 2 7 -6 -4 -6 4 2 -7 -5 -4 7 -1z" />
      </g>

      {/* Dashed flight trail */}
      <path
        d="M48 190 C 82 152, 88 110, 132 102 C 168 96, 174 138, 142 146 C 112 154, 102 122, 140 110 C 172 100, 190 130, 216 142"
        fill="none"
        stroke={C.white}
        strokeWidth="2.6"
        strokeDasharray="2 9"
        strokeLinecap="round"
        opacity="0.95"
      />

      {/* Main paper plane */}
      <g transform="translate(196 128) rotate(16)">
        <polygon points="0,22 96,-12 48,50" fill={C.ink} opacity="0.18" transform="translate(5 7)" />
        <polygon points="0,22 96,-12 48,50" fill={C.white} stroke={C.ink} strokeWidth="2.5" strokeLinejoin="round" />
        <polygon points="48,50 96,-12 40,26" fill={C.coral} stroke={C.ink} strokeWidth="2.3" strokeLinejoin="round" />
        <polygon points="0,22 40,26 48,50" fill={C.coralLight} stroke={C.ink} strokeWidth="2.3" strokeLinejoin="round" />
        <path d="M0 22 L96 -12" fill="none" stroke={C.ink} strokeOpacity="0.3" strokeWidth="1.2" />
        <polygon points="96,-12 104,-22 88,-14" fill={C.honey} stroke={C.ink} strokeWidth="1.5" strokeLinejoin="round" />
      </g>

      {/* Tiny far birds */}
      <path d="M64 46 l10 -7 8 5 M90 34 l9 -6 8 5" fill="none" stroke={C.ink} strokeWidth="1.8" strokeLinecap="round" opacity="0.5" />
    </>
  );
}

function MazeArt() {
  const cell = 26;
  const ox = 52;
  const oy = 34;
  // Wall segments on a 10 x 7 grid.
  const walls: Array<[number, number, number, number]> = [
    [0, 0, 10, 1], [0, 6, 10, 1],
    [0, 1, 1, 2], [0, 4, 1, 2],
    [9, 1, 1, 5],
    [2, 0, 1, 4], [2, 3, 3, 1],
    [4, 1, 1, 1], [1, 4, 2, 1],
    [5, 1, 1, 4], [5, 4, 3, 1],
    [7, 0, 1, 3], [7, 3, 1, 1],
    [3, 5, 1, 1],
  ];
  return (
    <>
      <rect width="400" height="260" fill={C.sageLight} />
      <polygon points="0,0 400,0 400,64 0,110" fill={C.sage} opacity="0.5" />
      <circle cx="344" cy="220" r="76" fill={C.sage} opacity="0.55" />
      <circle cx="44" cy="52" r="36" fill={C.honey} opacity="0.8" />
      <polygon points="0,222 400,194 400,260 0,260" fill={C.sageDeep} opacity="0.35" />

      {/* Compass stamp */}
      <g transform="rotate(-10 57 220)" opacity="0.85">
        <circle cx="57" cy="220" r="22" fill={C.paper} stroke={C.ink} strokeWidth="1.8" />
        <path d="M57 204 L62 220 L57 236 L52 220 Z" fill={C.coral} stroke={C.ink} strokeWidth="1.2" />
        <path d="M41 220 L57 215 L73 220 L57 225 Z" fill="none" stroke={C.ink} strokeWidth="1.2" />
      </g>

      <g transform="rotate(-2 200 130)">
        {/* Board shadow + floor */}
        <rect x={ox + 5} y={oy + 7} width={cell * 10} height={cell * 7} rx="5" fill={C.ink} opacity="0.2" />
        <rect x={ox} y={oy} width={cell * 10} height={cell * 7} rx="4" fill={C.paper} stroke={C.ink} strokeWidth="2.2" />
        <polygon points={`${ox + cell * 10 - 26},${oy} ${ox + cell * 10},${oy} ${ox + cell * 10},${oy + 26}`} fill={C.honey} stroke={C.ink} strokeWidth="2" strokeLinejoin="round" />
        {/* Path solution */}
        <path
          d={`M${ox + cell * 0.5} ${oy + cell * 5.5} L${ox + cell * 0.5} ${oy + cell * 3.5} L${ox + cell * 1.5} ${oy + cell * 3.5} L${ox + cell * 1.5} ${oy + cell * 1.5} L${ox + cell * 3.5} ${oy + cell * 1.5} L${ox + cell * 3.5} ${oy + cell * 2.5} L${ox + cell * 4.5} ${oy + cell * 2.5} L${ox + cell * 4.5} ${oy + cell * 0.5} L${ox + cell * 6.5} ${oy + cell * 0.5} L${ox + cell * 6.5} ${oy + cell * 2.5} L${ox + cell * 8.5} ${oy + cell * 2.5} L${ox + cell * 8.5} ${oy + cell * 5.5}`}
          fill="none"
          stroke={C.coral}
          strokeWidth="2.4"
          strokeDasharray="2 7"
          strokeLinecap="round"
        />
        {/* Walls with fold shadow */}
        {walls.map(([cx, cy, cw, ch], i) => (
          <g key={i}>
            <rect x={ox + cx * cell + 3} y={oy + cy * cell + 3} width={cw * cell} height={ch * cell} rx="3" fill={C.ink} opacity="0.16" />
            <rect x={ox + cx * cell} y={oy + cy * cell} width={cw * cell} height={ch * cell} rx="3" fill={C.sageDeep} stroke={C.ink} strokeWidth="1.7" />
            <path d={`M${ox + cx * cell + 3} ${oy + cy * cell + 1.8} h${cw * cell - 6}`} stroke={C.sageLight} strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />
          </g>
        ))}
        {/* Stars */}
        <g fill={C.honey} stroke={C.ink} strokeWidth="1.6" strokeLinejoin="round">
          <path d={`M${ox + cell * 2.5} ${oy + cell * 4.4} l2.5 5 5.5 .6 -4 3.6 1.1 5.4 -5.1 -2.8 -5.1 2.8 1.1 -5.4 -4 -3.6 5.5 -.6z`} />
          <path d={`M${ox + cell * 6.5} ${oy + cell * 4.4} l2.5 5 5.5 .6 -4 3.6 1.1 5.4 -5.1 -2.8 -5.1 2.8 1.1 -5.4 -4 -3.6 5.5 -.6z`} />
        </g>
        {/* Player marker */}
        <circle cx={ox + cell * 0.5} cy={oy + cell * 5.5} r="8.5" fill={C.coral} stroke={C.ink} strokeWidth="2" />
        <circle cx={ox + cell * 0.5} cy={oy + cell * 5.5} r="3" fill={C.white} />
        {/* Exit flag */}
        <g transform={`translate(${ox + cell * 8.5} ${oy + cell * 5.5})`}>
          <path d="M0 8 L0 -16" stroke={C.ink} strokeWidth="2.4" strokeLinecap="round" />
          <polygon points="0,-16 17,-11 0,-5" fill={C.coral} stroke={C.ink} strokeWidth="1.8" strokeLinejoin="round" />
          <circle cx="0" cy="8" r="4.5" fill={C.honey} stroke={C.ink} strokeWidth="1.7" />
        </g>
      </g>

      <polygon points="30,78 46,66 52,86 34,92" fill={C.coralLight} stroke={C.ink} strokeWidth="1.6" strokeLinejoin="round" />
      <polygon points="350,102 368,92 374,112 354,118" fill={C.honeyLight} stroke={C.ink} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M28 144 l10 -8 8 6 M368 152 l10 -8 8 6" fill="none" stroke={C.ink} strokeWidth="1.8" strokeLinecap="round" opacity="0.45" />
    </>
  );
}

function StackArt() {
  return (
    <>
      <rect width="400" height="260" fill={C.honey} />
      <circle cx="200" cy="138" r="112" fill={C.honeyLight} opacity="0.7" />
      <circle cx="200" cy="138" r="126" fill="none" stroke={C.ink} strokeOpacity="0.14" strokeDasharray="3 9" />
      <polygon points="0,224 400,224 400,260 0,260" fill={C.sage} />
      <polygon points="0,224 400,224 400,234 0,234" fill={C.ink} opacity="0.16" />
      <rect x="96" y="218" width="214" height="12" rx="4" fill={C.honeyDeep} opacity="0.25" />

      {/* Crane & cable */}
      <g>
        <path d="M288 0 L288 14" stroke={C.ink} strokeWidth="2.4" />
        <polygon points="288,10 304,18 288,28 280,20" fill={C.coral} stroke={C.ink} strokeWidth="2" strokeLinejoin="round" />
        <path d="M288 28 L288 72" stroke={C.ink} strokeWidth="2" strokeDasharray="4 4" />
        <g transform="rotate(-6 288 96)">
          <rect x="250" y="72" width="76" height="46" rx="4" fill={C.skyLight} stroke={C.ink} strokeWidth="2.2" />
          <rect x="278" y="72" width="16" height="46" fill={C.coral} opacity="0.85" />
          <path d="M250 94 H326" stroke={C.ink} strokeOpacity="0.35" strokeWidth="1.4" />
          <path d="M266 86 L288 96 L310 86" fill="none" stroke={C.ink} strokeWidth="1.6" />
        </g>
      </g>

      {/* Tower: lean groups */}
      <g transform="rotate(3.5 200 224)">
        {/* Base book */}
        <rect x="126" y="192" width="150" height="30" rx="4" fill={C.sageDeep} stroke={C.ink} strokeWidth="2.3" />
        <rect x="134" y="198" width="134" height="18" rx="2" fill="none" stroke={C.sageLight} strokeWidth="1.5" />
        <path d="M126 206 H276" stroke={C.ink} strokeOpacity="0.3" strokeWidth="1.2" />
        {/* Big parcel */}
        <rect x="140" y="144" width="122" height="50" rx="3" fill={C.paper} stroke={C.ink} strokeWidth="2.3" />
        <polygon points="140,144 170,144 170,194 140,194" fill={C.coral} opacity="0.92" />
        <path d="M170 144 V194 M140 168 H262" stroke={C.ink} strokeOpacity="0.3" strokeWidth="1.3" />
        <rect x="188" y="157" width="34" height="22" rx="2" fill={C.honeyLight} stroke={C.ink} strokeWidth="1.5" transform="rotate(-4 205 168)" />
        {/* Envelope */}
        <g transform="rotate(-5 204 118)">
          <rect x="154" y="96" width="102" height="48" rx="3" fill={C.white} stroke={C.ink} strokeWidth="2.2" />
          <path d="M154 96 L205 126 L256 96" fill="none" stroke={C.ink} strokeWidth="2" strokeLinejoin="round" />
          <path d="M154 144 L188 118 M256 144 L222 118" fill="none" stroke={C.ink} strokeOpacity="0.3" strokeWidth="1.3" />
          <circle cx="224" cy="108" r="8" fill={C.coral} stroke={C.ink} strokeWidth="1.6" />
        </g>
        {/* Thin book */}
        <g transform="rotate(4 206 82)">
          <rect x="166" y="70" width="86" height="21" rx="3" fill={C.skyDeep} stroke={C.ink} strokeWidth="2.2" />
          <rect x="174" y="76" width="56" height="4" rx="2" fill={C.skyLight} opacity="0.8" />
          <rect x="230" y="75" width="16" height="11" rx="1.5" fill={C.honey} />
        </g>
        {/* Little parcel top */}
        <g transform="rotate(-3 204 52)">
          <rect x="174" y="34" width="62" height="36" rx="3" fill={C.coralLight} stroke={C.ink} strokeWidth="2.2" />
          <path d="M205 34 V70 M174 52 H236" stroke={C.coralDeep} strokeWidth="4" opacity="0.85" />
          <path d="M174 34 L205 52 L236 34" fill="none" stroke={C.ink} strokeOpacity="0.3" strokeWidth="1.3" />
        </g>
      </g>

      {/* Sparkles + weight arrows */}
      <g fill={C.white} stroke={C.ink} strokeWidth="1.5" strokeLinejoin="round">
        <path d="M72 74 l4 10 11 1 -8 7 2 11 -9 -6 -10 6 3 -11 -8 -7 11 -1z" />
        <path d="M334 140 l3 8 8 1 -6 5 2 8 -7 -5 -7 5 2 -8 -6 -5 8 -1z" />
      </g>
      <path d="M338 62 l7 14 M345 76 l-8 -1 M345 76 l1 -8" fill="none" stroke={C.ink} strokeWidth="2.2" strokeLinecap="round" opacity="0.55" />
      <path d="M58 164 l6 -12 M64 152 l-7 1 M64 152 l0 7" fill="none" stroke={C.ink} strokeWidth="2.2" strokeLinecap="round" opacity="0.55" />
    </>
  );
}

function ChessArt() {
  const A = { x: 52, y: 172 };
  const B = { x: 256, y: 112 };
  const D = { x: 126, y: 236 };
  const Cc = { x: 356, y: 172 };
  const lerp = (p: { x: number; y: number }, q: { x: number; y: number }, t: number) => ({
    x: p.x + (q.x - p.x) * t,
    y: p.y + (q.y - p.y) * t,
  });
  const sq = (col: number, row: number) => {
    const n = 5;
    const p1 = lerp(lerp(A, B, col / n), lerp(D, Cc, col / n), row / n);
    const p2 = lerp(lerp(A, B, (col + 1) / n), lerp(D, Cc, (col + 1) / n), row / n);
    const p3 = lerp(lerp(A, B, (col + 1) / n), lerp(D, Cc, (col + 1) / n), (row + 1) / n);
    const p4 = lerp(lerp(A, B, col / n), lerp(D, Cc, col / n), (row + 1) / n);
    return `${p1.x},${p1.y} ${p2.x},${p2.y} ${p3.x},${p3.y} ${p4.x},${p4.y}`;
  };
  const squares = [];
  for (let r = 0; r < 5; r += 1) {
    for (let c = 0; c < 5; c += 1) {
      squares.push(
        <polygon key={`${r}-${c}`} points={sq(c, r)} fill={(r + c) % 2 === 0 ? C.paper : C.coral} stroke={C.ink} strokeOpacity="0.28" strokeWidth="1" />,
      );
    }
  }
  return (
    <>
      <rect width="400" height="260" fill="#2E2B27" />
      <circle cx="72" cy="58" r="48" fill={C.honey} opacity="0.92" />
      <path d="M0 220 L400 178 L400 260 L0 260 Z" fill="#1F1D1A" />
      <path d="M0 0 L154 0 L58 98 L0 98 Z" fill={C.coral} opacity="0.85" />
      <path d="M0 44 L100 44 L0 140 Z" fill={C.coralDeep} opacity="0.65" />
      <circle cx="330" cy="54" r="26" fill="none" stroke={C.paper} strokeOpacity="0.25" strokeDasharray="3 7" />

      {/* Board thickness and top */}
      <polygon points="52,172 126,236 126,250 52,186" fill="#B5A38B" stroke={C.ink} strokeWidth="2" />
      <polygon points={`${D.x},${D.y} ${Cc.x},${Cc.y} ${Cc.x},${Cc.y + 14} ${D.x},${D.y + 14}`} fill="#8E7C66" stroke={C.ink} strokeWidth="2" />
      <polygon points={`${A.x},${A.y} ${B.x},${B.y} ${Cc.x},${Cc.y} ${D.x},${D.y}`} fill={C.paper} stroke={C.ink} strokeWidth="2.4" strokeLinejoin="round" />
      {squares}
      <polygon points={`${A.x},${A.y} ${B.x},${B.y} ${Cc.x},${Cc.y} ${D.x},${D.y}`} fill="none" stroke={C.ink} strokeWidth="2.4" strokeLinejoin="round" />

      {/* Coral king */}
      <g transform="translate(140 148)">
        <ellipse cx="0" cy="58" rx="34" ry="8" fill="#1B1917" opacity="0.5" />
        <polygon points="-26,52 26,52 20,40 -20,40" fill={C.coralDeep} stroke={C.ink} strokeWidth="2.2" strokeLinejoin="round" />
        <polygon points="-18,40 18,40 11,8 -11,8" fill={C.coral} stroke={C.ink} strokeWidth="2.2" strokeLinejoin="round" />
        <polygon points="-11,8 11,8 3,-4 -3,-4" fill={C.coralDeep} stroke={C.ink} strokeWidth="2" strokeLinejoin="round" />
        <polygon points="-22,-4 22,-4 18,-22 8,-12 0,-28 -8,-12 -18,-22" fill={C.honey} stroke={C.ink} strokeWidth="2.2" strokeLinejoin="round" />
        <rect x="-2.5" y="-44" width="5" height="18" rx="1.5" fill={C.honey} stroke={C.ink} strokeWidth="1.8" />
        <rect x="-9" y="-38" width="18" height="5" rx="1.5" fill={C.honey} stroke={C.ink} strokeWidth="1.8" />
        <path d="M0 -4 L0 40 M-12 42 L12 42" fill="none" stroke={C.ink} strokeOpacity="0.3" strokeWidth="1.3" />
        <circle cx="-4" cy="2" r="2" fill={C.ink} />
        <circle cx="4" cy="2" r="2" fill={C.ink} />
      </g>

      {/* Ivory folded knight */}
      <g transform="translate(252 132)">
        <ellipse cx="0" cy="64" rx="38" ry="9" fill="#1B1917" opacity="0.5" />
        <polygon points="-28,58 28,58 22,44 -22,44" fill={C.paperDeep} stroke={C.ink} strokeWidth="2.2" strokeLinejoin="round" />
        <polygon points="-18,44 18,44 22,8 10,-20 -8,-12 -25,16 -13,30 -19,42" fill={C.paper} stroke={C.ink} strokeWidth="2.3" strokeLinejoin="round" />
        <polygon points="10,-20 22,4 22,8 6,-4" fill={C.paperDeep} stroke={C.ink} strokeWidth="2" strokeLinejoin="round" />
        <polygon points="4,-20 10,-38 16,-18" fill={C.paper} stroke={C.ink} strokeWidth="2" strokeLinejoin="round" />
        <polygon points="-12,-12 -18,-30 -2,-18" fill={C.paperDeep} stroke={C.ink} strokeWidth="2" strokeLinejoin="round" />
        <polygon points="-25,16 -36,22 -26,28 -18,24" fill={C.sky} stroke={C.ink} strokeWidth="2" strokeLinejoin="round" />
        <circle cx="-14" cy="-3" r="2.4" fill={C.ink} />
        <path d="M10 -20 L-4 16 L-13 30 M-4 16 L16 30" fill="none" stroke={C.ink} strokeOpacity="0.3" strokeWidth="1.3" />
        <polygon points="-18,52 18,52 16,58 -16,58" fill={C.skyLight} stroke={C.ink} strokeWidth="1.7" strokeLinejoin="round" />
      </g>

      <g fill={C.honey} stroke={C.ink} strokeWidth="1.4" strokeLinejoin="round">
        <path d="M306 68 l3 7 8 1 -6 5 2 8 -7 -5 -7 5 2 -8 -6 -5 8 -1z" />
        <path d="M54 220 l2 6 7 1 -5 4 2 7 -6 -4 -6 4 2 -7 -5 -4 7 -1z" />
      </g>
      <polygon points="332,104 356,94 364,118 340,128" fill={C.coral} stroke={C.ink} strokeWidth="1.8" strokeLinejoin="round" />
    </>
  );
}

function GolfArt() {
  return (
    <>
      <rect width="400" height="260" fill={C.sage} />
      <polygon points="0,0 400,0 400,92 0,142" fill={C.sageLight} opacity="0.75" />
      <circle cx="62" cy="54" r="38" fill={C.honey} opacity="0.85" />
      <path d="M22 200 l14 -12 10 8 M358 54 l12 -10 10 8" fill="none" stroke={C.ink} strokeWidth="1.9" strokeLinecap="round" opacity="0.45" />

      {/* Course sheet */}
      <g transform="rotate(-3 200 134)">
        <polygon points="44,64 334,44 366,214 76,238" fill={C.ink} opacity="0.2" transform="translate(5 7)" />
        <polygon points="44,64 334,44 366,214 76,238" fill={C.sageDeep} stroke={C.ink} strokeWidth="2.3" strokeLinejoin="round" />
        <polygon points="44,64 334,44 358,206 68,230" fill="#A9C7AB" stroke={C.ink} strokeWidth="2.2" strokeLinejoin="round" />
        <polygon points="44,64 334,44 358,206 68,230" fill="none" stroke={C.ink} strokeOpacity="0.25" strokeDasharray="5 5" strokeWidth="1.2" />

        {/* Tee box */}
        <polygon points="88,184 134,180 140,208 94,212" fill={C.sageLight} stroke={C.ink} strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M108 196 L118 195 M113 190 L113 201" stroke={C.ink} strokeWidth="1.6" strokeLinecap="round" opacity="0.6" />

        {/* Sand trap */}
        <polygon points="236,168 258,148 292,144 316,160 314,184 286,198 252,192" fill={C.honeyLight} stroke={C.ink} strokeWidth="1.9" strokeLinejoin="round" />
        <path d="M252 168 l8 -6 7 5 M278 158 l7 -5 6 5 M288 178 l6 -4 5 5" fill="none" stroke={C.honeyDeep} strokeWidth="1.6" strokeLinecap="round" />

        {/* Pond */}
        <polygon points="166,84 196,68 238,72 256,92 238,114 200,118 172,104" fill={C.sky} stroke={C.ink} strokeWidth="1.9" strokeLinejoin="round" />
        <path d="M190 88 q8 -5 16 0 t16 0 M202 102 q7 -4 14 0" fill="none" stroke={C.skyLight} strokeWidth="1.8" strokeLinecap="round" />
        <polygon points="176,92 198,80 214,86 194,98" fill={C.skyLight} opacity="0.4" />

        {/* Folded wall */}
        <g stroke={C.ink} strokeWidth="1.8" strokeLinejoin="round">
          <polygon points="252,82 264,78 270,136 258,142" fill={C.coral} />
          <polygon points="264,78 272,84 278,138 270,136" fill={C.coralDeep} />
          <polygon points="126,94 136,93 140,124 130,126" fill={C.coral} />
          <polygon points="136,93 143,98 146,126 140,124" fill={C.coralDeep} />
        </g>

        {/* Hole + flag */}
        <ellipse cx="318" cy="108" rx="13" ry="8" fill={C.ink} />
        <ellipse cx="318" cy="106" rx="11" ry="6" fill="#3D3A35" stroke={C.paper} strokeWidth="1.5" />
        <path d="M318 106 V56" stroke={C.ink} strokeWidth="2.4" strokeLinecap="round" />
        <polygon points="318,56 348,66 318,78" fill={C.coral} stroke={C.ink} strokeWidth="1.9" strokeLinejoin="round" />
        <path d="M320 64 L340 67" stroke={C.paper} strokeWidth="1.4" opacity="0.5" />

        {/* Putt line */}
        <path d="M122 192 C 170 180, 210 142, 266 130 S 300 114, 312 109" fill="none" stroke={C.white} strokeWidth="2.6" strokeDasharray="2 8" strokeLinecap="round" />
        {/* Ball */}
        <ellipse cx="120" cy="198" rx="11" ry="6" fill={C.ink} opacity="0.25" />
        <circle cx="118" cy="190" r="10.5" fill={C.white} stroke={C.ink} strokeWidth="2.1" />
        <path d="M112 186 q3 -3 7 -3" fill="none" stroke={C.paperDeep} strokeWidth="2" strokeLinecap="round" />
        <circle cx="121" cy="190" r="1" fill={C.ink} opacity="0.3" />
        <circle cx="117" cy="193" r="1" fill={C.ink} opacity="0.3" />

        {/* Pencil */}
        <g transform="rotate(22 340 186)">
          <rect x="322" y="180" width="64" height="10" rx="2" fill={C.honey} stroke={C.ink} strokeWidth="1.8" />
          <polygon points="386,180 398,185 386,190" fill={C.paper} stroke={C.ink} strokeWidth="1.8" strokeLinejoin="round" />
          <polygon points="393,183.5 398,185 393,186.5" fill={C.ink} />
          <rect x="322" y="180" width="10" height="10" fill={C.coral} stroke={C.ink} strokeWidth="1.8" />
        </g>
      </g>

      {/* Little pine trees */}
      <g stroke={C.ink} strokeWidth="1.9" strokeLinejoin="round">
        <polygon points="48,190 64,158 80,190" fill={C.sageDeep} />
        <polygon points="48,190 64,172 80,190 72,196 56,196" fill={C.sageLight} />
        <rect x="61" y="192" width="6" height="14" fill={C.ink} />
        <polygon points="334,210 348,182 362,210" fill={C.sageDeep} />
        <polygon points="334,210 348,194 362,210 354,216 342,216" fill={C.sageLight} />
        <rect x="345" y="212" width="6" height="12" fill={C.ink} />
      </g>
      <path d="M358 84 l3 8 9 1 -7 5 2 9 -7 -5 -8 5 2 -9 -6 -5 8 -1z" fill={C.honey} stroke={C.ink} strokeWidth="1.6" strokeLinejoin="round" />
    </>
  );
}

export function GameArtwork({ id, className = '' }: { id: GameId; className?: string }) {
  return (
    <svg
      className={`artwork ${className}`.trim()}
      viewBox="0 0 400 260"
      role="img"
      aria-label={LABELS[id]}
      preserveAspectRatio="xMidYMid slice"
    >
      {id === 'match' ? <MatchArt /> : null}
      {id === 'blocks' ? <BlocksArt /> : null}
      {id === 'dash' ? <DashArt /> : null}
      {id === 'flight' ? <FlightArt /> : null}
      {id === 'maze' ? <MazeArt /> : null}
      {id === 'stack' ? <StackArt /> : null}
      {id === 'chess' ? <ChessArt /> : null}
      {id === 'golf' ? <GolfArt /> : null}
    </svg>
  );
}
