export function OrigamiHero() {
  return (
    <svg
      className="origami-hero"
      viewBox="0 0 640 640"
      role="img"
      aria-label="An origami crane gliding above a folded fox on a layered paper landscape"
    >
      <defs>
        <linearGradient id="oh-sun" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F6DFA4" />
          <stop offset="0.55" stopColor="#EBCB77" />
          <stop offset="1" stopColor="#DDB85C" />
        </linearGradient>
        <linearGradient id="oh-craneLight" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F8AC9C" />
          <stop offset="0.6" stopColor="#ED806D" />
          <stop offset="1" stopColor="#D66A58" />
        </linearGradient>
        <linearGradient id="oh-craneDeep" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#D96C5A" />
          <stop offset="1" stopColor="#B65243" />
        </linearGradient>
        <linearGradient id="oh-wingCream" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFFBF2" />
          <stop offset="0.65" stopColor="#F7EDDD" />
          <stop offset="1" stopColor="#E8D8C0" />
        </linearGradient>
        <linearGradient id="oh-wingHoney" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F7E4AF" />
          <stop offset="1" stopColor="#E2BA5F" />
        </linearGradient>
        <linearGradient id="oh-foxCream" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFF9EE" />
          <stop offset="1" stopColor="#EFDFC7" />
        </linearGradient>
        <linearGradient id="oh-hillBack" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#D3DFCE" />
          <stop offset="1" stopColor="#B8CCBA" />
        </linearGradient>
        <linearGradient id="oh-hillMid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#A8C1AB" />
          <stop offset="1" stopColor="#7F9E89" />
        </linearGradient>
        <linearGradient id="oh-baseTop" x1="0" y1="0" x2="1" y2="0.4">
          <stop offset="0" stopColor="#FFFDF7" />
          <stop offset="0.6" stopColor="#F7F0E3" />
          <stop offset="1" stopColor="#EADECB" />
        </linearGradient>
        <linearGradient id="oh-baseFront" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#D9CCB8" />
          <stop offset="1" stopColor="#BBA98E" />
        </linearGradient>
        <filter id="oh-lift" x="-30%" y="-30%" width="170%" height="170%">
          <feDropShadow dx="2" dy="10" stdDeviation="8" floodColor="#3A2A19" floodOpacity="0.22" />
        </filter>
        <filter id="oh-lift-small" x="-30%" y="-30%" width="170%" height="170%">
          <feDropShadow dx="1" dy="6" stdDeviation="5" floodColor="#3A2A19" floodOpacity="0.2" />
        </filter>
      </defs>

      {/* Sun disc and rings */}
      <g className="oh-sun-group">
        <circle cx="398" cy="246" r="172" fill="url(#oh-sun)" opacity="0.92" />
        <circle cx="398" cy="246" r="188" fill="none" stroke="#292724" strokeOpacity="0.2" strokeWidth="1.4" strokeDasharray="3 9" />
        <circle cx="398" cy="246" r="150" fill="none" stroke="#FFF8E8" strokeOpacity="0.3" strokeWidth="1" />
        <path d="M250 190 L398 74 L560 268" fill="none" stroke="#FFF8E8" strokeOpacity="0.28" strokeWidth="1.5" />
        <path d="M398 74 L398 418" fill="none" stroke="#292724" strokeOpacity="0.07" strokeWidth="1.2" />
      </g>

      {/* Cloud wedges */}
      <g className="oh-cloud oh-cloud--a" opacity="0.85">
        <polygon points="24,268 96,228 148,248 186,228 236,262 206,300 54,308 16,292" fill="#C9D9E7" />
        <polygon points="24,268 96,228 112,272 54,308 16,292" fill="#B5C9DB" />
        <path d="M96 228 L112 272" stroke="#F5EFE4" strokeOpacity="0.55" strokeWidth="1.4" />
      </g>
      <g className="oh-cloud oh-cloud--b" opacity="0.8">
        <polygon points="470,86 514,62 566,82 598,70 618,104 568,120 506,112" fill="#D6E1EA" />
        <polygon points="514,62 530,98 568,120 506,112 470,86" fill="#C1D2E0" />
      </g>

      {/* Loose paper confetti */}
      <g className="oh-confetti">
        <polygon points="66,82 84,68 92,88 72,96" fill="#ED806D" opacity="0.85" />
        <polygon points="574,372 594,360 600,382 580,390" fill="#8FAF98" opacity="0.9" />
        <polygon points="548,156 560,146 566,162 552,168" fill="#8CAAC8" opacity="0.85" />
        <polygon points="92,390 104,380 110,396 96,402" fill="#EBCB77" />
        <path d="M286 48 l7 14 15 2 -11 11 3 15 -14 -7 -14 7 3 -15 -11 -11 15 -2z" fill="#EBCB77" stroke="#292724" strokeWidth="1.1" strokeLinejoin="round" opacity="0.9" transform="scale(0.62) translate(292 12)" />
      </g>

      {/* Folded hills */}
      <g className="oh-hills">
        <polygon points="0,556 0,452 104,374 214,486 318,414 442,514 540,446 640,500 640,556" fill="url(#oh-hillBack)" />
        <path d="M104 374 L128 500 M318 414 L344 516 M540 446 L560 512" fill="none" stroke="#292724" strokeOpacity="0.14" strokeWidth="1.4" />
        <polygon points="0,570 84,504 190,440 304,524 422,458 542,518 640,472 640,570" fill="url(#oh-hillMid)" />
        <polygon points="190,440 214,540 304,524" fill="#6E8D78" opacity="0.35" />
        <polygon points="422,458 448,536 542,518" fill="#6E8D78" opacity="0.28" />
        <path d="M84 504 L104 558 M190 440 L214 540 M542 518 L558 566" fill="none" stroke="#292724" strokeOpacity="0.16" strokeWidth="1.5" />
      </g>

      {/* Floating animal card */}
      <g className="oh-card" filter="url(#oh-lift)">
        <g transform="rotate(-9 122 188)">
          <rect x="66" y="118" width="112" height="142" rx="7" fill="#FFF9EF" stroke="#292724" strokeWidth="2.2" />
          <rect x="74" y="126" width="96" height="126" rx="3" fill="none" stroke="#ED806D" strokeWidth="1.5" strokeDasharray="4 4" />
          <g transform="translate(92 146)">
            <polygon points="22,10 34,0 46,10 58,0 68,22 44,48 16,32" fill="#ED806D" stroke="#292724" strokeWidth="1.4" strokeLinejoin="round" />
            <polygon points="34,0 46,10 44,26 26,20" fill="#F7EDDD" stroke="#292724" strokeWidth="1.4" strokeLinejoin="round" />
            <polygon points="58,0 68,22 52,28 46,10" fill="#EBCB77" stroke="#292724" strokeWidth="1.4" strokeLinejoin="round" />
            <circle cx="38" cy="20" r="1.6" fill="#292724" />
          </g>
          <rect x="86" y="214" width="58" height="4" rx="2" fill="#292724" opacity="0.7" />
          <rect x="86" y="226" width="36" height="3" rx="1.5" fill="#292724" opacity="0.32" />
          <path d="M108 112 L144 112 L148 128 L112 128 Z" fill="#EBCB77" opacity="0.9" transform="rotate(-3 128 120)" />
        </g>
      </g>

      {/* Paper plane with looping trail */}
      <path
        className="oh-trail"
        d="M58 118 C 114 32, 206 38, 230 94 C 246 132, 214 152, 250 146"
        fill="none"
        stroke="#5C7E9F"
        strokeWidth="1.8"
        strokeDasharray="2 8"
        strokeLinecap="round"
      />
      <g className="oh-plane" filter="url(#oh-lift-small)">
        <g transform="translate(248 134) rotate(8)">
          <polygon points="0,24 82,0 42,52" fill="#FFFBF2" stroke="#292724" strokeWidth="2" strokeLinejoin="round" />
          <polygon points="42,52 82,0 38,30" fill="#8CAAC8" stroke="#292724" strokeWidth="2" strokeLinejoin="round" />
          <polygon points="0,24 38,30 42,52" fill="#C9D9E7" stroke="#292724" strokeWidth="2" strokeLinejoin="round" />
          <path d="M0 24 L82 0" stroke="#292724" strokeOpacity="0.3" strokeWidth="1.2" />
        </g>
      </g>

      {/* Base platform */}
      <g className="oh-base">
        <ellipse cx="318" cy="592" rx="262" ry="22" fill="#3A2A19" opacity="0.16" />
        <polygon points="60,524 556,500 580,536 82,564" fill="url(#oh-baseFront)" stroke="#292724" strokeOpacity="0.35" strokeWidth="1.5" strokeLinejoin="round" />
        <polygon points="82,564 580,536 566,566 98,594" fill="#A9957A" opacity="0.5" />
        <polygon points="60,524 556,500 580,536 82,564" fill="url(#oh-baseTop)" stroke="#292724" strokeOpacity="0.3" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M84 542 L568 516" fill="none" stroke="#292724" strokeOpacity="0.14" strokeWidth="1.2" />
        <path d="M302 514 L328 512 L352 552 L320 554 Z" fill="#D9CCB8" opacity="0.55" />
        <path d="M322 512 L352 552" fill="none" stroke="#292724" strokeOpacity="0.12" strokeWidth="1.2" />
      </g>

      {/* Fox */}
      <g className="oh-fox" filter="url(#oh-lift-small)">
        {/* Tail */}
        <polygon points="214,488 288,430 308,444 300,482 252,512 222,506" fill="url(#oh-craneLight)" stroke="#292724" strokeWidth="2" strokeLinejoin="round" />
        <polygon points="288,430 308,444 300,482 276,466" fill="#FFF9EE" stroke="#292724" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M218 490 L276 466" fill="none" stroke="#292724" strokeOpacity="0.3" strokeWidth="1.2" />
        {/* Rear body */}
        <polygon points="190,458 250,478 248,506 190,512" fill="url(#oh-craneDeep)" stroke="#292724" strokeWidth="2" strokeLinejoin="round" />
        {/* Chest */}
        <polygon points="146,442 196,432 224,494 200,510 148,512" fill="url(#oh-craneLight)" stroke="#292724" strokeWidth="2" strokeLinejoin="round" />
        <polygon points="164,442 184,440 198,500 168,506" fill="url(#oh-foxCream)" stroke="#292724" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M174 444 L181 502" fill="none" stroke="#292724" strokeOpacity="0.28" strokeWidth="1.2" />
        {/* Front legs */}
        <polygon points="238,484 260,482 262,512 240,514" fill="url(#oh-craneDeep)" stroke="#292724" strokeWidth="1.8" strokeLinejoin="round" />
        <polygon points="238,504 262,502 262,514 238,516" fill="#FFF9EE" stroke="#292724" strokeWidth="1.6" strokeLinejoin="round" />
        {/* Head and ears */}
        <polygon points="138,394 122,326 164,370" fill="url(#oh-wingCream)" stroke="#292724" strokeWidth="2" strokeLinejoin="round" />
        <polygon points="134,376 129,342 150,368" fill="#EBCB77" opacity="0.85" />
        <polygon points="166,368 196,312 210,386" fill="url(#oh-craneLight)" stroke="#292724" strokeWidth="2" strokeLinejoin="round" />
        <polygon points="178,366 194,332 201,378" fill="#B65243" opacity="0.55" />
        <polygon points="132,390 168,360 212,384 202,428 164,448 128,424" fill="url(#oh-foxCream)" stroke="#292724" strokeWidth="2" strokeLinejoin="round" />
        <polygon points="212,384 202,428 164,448 178,414" fill="url(#oh-craneLight)" stroke="#292724" strokeWidth="2" strokeLinejoin="round" />
        <polygon points="156,426 178,414 190,432 170,448" fill="#FFF9EE" stroke="#292724" strokeWidth="1.6" strokeLinejoin="round" />
        <polygon points="172,416 180,422 172,430 164,422" fill="#292724" />
        <polygon points="150,394 158,398 150,403 144,399" fill="#292724" />
        <polygon points="182,392 190,388 190,397 183,397" fill="#292724" />
        <path d="M168 360 L178 414 L164 448" fill="none" stroke="#292724" strokeOpacity="0.3" strokeWidth="1.3" />
        <path d="M136 390 L150 403 M212 384 L190 397" fill="none" stroke="#292724" strokeOpacity="0.25" strokeWidth="1.1" />
      </g>

      {/* Main crane */}
      <g className="oh-crane">
        {/* Far wing */}
        <polygon points="398,244 456,68 486,246 430,276" fill="url(#oh-wingHoney)" stroke="#292724" strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M456 68 L440 252" fill="none" stroke="#292724" strokeOpacity="0.32" strokeWidth="1.4" />
        <polygon points="456,68 470,160 486,246 462,256" fill="#D7AC4F" opacity="0.4" />
        {/* Tail */}
        <polygon points="452,286 562,214 590,226 520,300 470,320" fill="url(#oh-craneDeep)" stroke="#292724" strokeWidth="2.2" strokeLinejoin="round" />
        <polygon points="562,214 590,226 590,226 570,246 540,232" fill="#FFF9EE" stroke="#292724" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M462 292 L568 234" fill="none" stroke="#292724" strokeOpacity="0.25" strokeWidth="1.3" />
        {/* Body */}
        <polygon points="316,286 398,236 472,280 390,348" fill="url(#oh-craneLight)" stroke="#292724" strokeWidth="2.2" strokeLinejoin="round" />
        <polygon points="316,286 390,348 472,280 448,326 374,352" fill="url(#oh-craneDeep)" stroke="#292724" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M348 306 L428 262 M390 348 L414 300" fill="none" stroke="#292724" strokeOpacity="0.25" strokeWidth="1.3" />
        {/* Neck and head */}
        <polygon points="330,300 262,226 222,208 204,220 246,240 306,330" fill="url(#oh-craneLight)" stroke="#292724" strokeWidth="2.2" strokeLinejoin="round" />
        <polygon points="222,208 182,198 210,226 204,220" fill="url(#oh-wingHoney)" stroke="#292724" strokeWidth="2" strokeLinejoin="round" />
        <polygon points="306,330 330,300 322,288 292,318" fill="url(#oh-craneDeep)" stroke="#292724" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M320 302 L238 222" fill="none" stroke="#292724" strokeOpacity="0.26" strokeWidth="1.3" />
        <circle cx="230" cy="216" r="2.4" fill="#292724" />
        {/* Near wing */}
        <polygon points="384,260 504,118 484,272 402,306" fill="url(#oh-wingCream)" stroke="#292724" strokeWidth="2.2" strokeLinejoin="round" />
        <polygon points="504,118 484,272 450,286 470,198" fill="#E3D2B8" opacity="0.55" />
        <path d="M504 118 L430 276" fill="none" stroke="#292724" strokeOpacity="0.3" strokeWidth="1.4" />
        <path d="M384 260 L422 248 L504 118" fill="none" stroke="#FFFDF8" strokeOpacity="0.7" strokeWidth="1.2" />
      </g>

      {/* Foreground sprigs */}
      <g className="oh-sprig" stroke="#292724" strokeWidth="1.5" strokeLinejoin="round">
        <polygon points="566,560 586,516 598,558 610,528 606,574 562,582" fill="#8FAF98" />
        <polygon points="566,560 586,516 588,558" fill="#B9CFB9" />
        <polygon points="30,576 46,542 58,568 72,544 66,586 28,590" fill="#7F9E89" />
      </g>
    </svg>
  );
}
