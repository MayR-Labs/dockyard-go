import type { ComponentChildren } from 'preact';
import type { Edge } from '../shared/model.ts';

// A drawing for each tool, on a field of 64 by 64. The light comes from the top left, and each stands on its own shadow.

export type Art = 'clock' | 'downloads' | 'tasks' | 'jots' | 'timer' | 'count' | 'typing' | 'games' | 'shot' | 'record' | 'pdf' | 'print' | 'qr' | 'calc' | 'draw' | 'docs' | 'json' | 'seo' | 'preview' | 'convert' | 'image' | 'bills' | 'money' | 'words' | 'calendar' | 'files' | 'contacts' | 'api' | 'mail' | 'ai' | 'devkit' | 'fill' | 'ads' | 'pass' | 'later' | 'tabs' | 'source' | 'home' | 'notifications' | 'focus' | 'catalogue' | 'layout' | 'theme';

/** From the top left to the bottom right */
const G = ({ id, a, b, up = false }: { id: string; a: string; b: string; up?: boolean }) => <linearGradient id={`art-${id}`} x1="0" y1="0" x2={up ? 0 : 1} y2="1"><stop stop-color={a} /><stop offset="1" stop-color={b} /></linearGradient>;
const on = (id: string) => `url(#art-${id})`;
/** Light along the upper edge of a thing */
const Shine = ({ d, w = 1.2, o = 0.55 }: { d: string; w?: number; o?: number }) => <path d={d} fill="none" stroke="#fff" stroke-opacity={o} stroke-width={w} stroke-linecap="round" />;
const Ground = ({ x = 32, y = 57.500, r = 20 }: { x?: number; y?: number; r?: number }) => <ellipse cx={x} cy={y} rx={r} ry="3" fill="#0b1b26" fill-opacity=".16" />;
const Pen = ({ x, y, k = 1, a = '#3b82f6', b = '#1e40af' }: { x: number; y: number; k?: number; a?: string; b?: string }) => (
  <g transform={`translate(${x} ${y}) rotate(45) scale(${k})`}>
    <path d="M-4-27h8v5h-8z" fill="#fb7185" /><path d="M-4-22h8v2.500h-8z" fill="#cbd5e1" /><path d="M-4-19.500h4V-6h-4z" fill={a} /><path d="M0-19.500h4V-6H0z" fill={b} />
    <path d="M-4-6h8L0 4z" fill="#fde2b8" /><path d="M-1.500-.500h3L0 4z" fill="#1f2937" />
  </g>
);

/** A window with its list of apps, on the side where it is */
const SIDE: Record<Edge | 'none', [x: number, y: number, w: number, h: number] | null> = { left: [11, 21, 11, 29], right: [42, 21, 11, 29], top: [11, 21, 42, 8], bottom: [11, 42, 42, 8], none: null };
const Layout = ({ side }: { side: Edge | 'none' }) => { const at = SIDE[side]; const flat = side === 'top' || side === 'bottom'; return <>
  <G id="l1" a="#7dd3fc" b="#0369a1" /><G id="l2" a="#fff" b="#dcecf7" up /><G id="l3" a="#ffb648" b="#f0780b" /><Ground y={58} r={23} />
  <rect x="6" y="9" width="52" height="46" rx="10" fill={on('l1')} /><Shine d="M16 10.200h32" /><circle cx="13.500" cy="15.200" r="1.900" fill="#fff" fill-opacity=".85" /><circle cx="19.500" cy="15.200" r="1.900" fill="#fff" fill-opacity=".55" />
  <rect x="11" y="21" width="42" height="29" rx="5" fill={on('l2')} />{at && <><rect x={at[0]} y={at[1]} width={at[2]} height={at[3]} rx="4" fill={on('l3')} />{[0, 1, 2].map((i) => <circle key={i} cx={flat ? at[0] + 7 + i * 8 : at[0] + 5.500} cy={flat ? at[1] + 4 : at[1] + 6 + i * 7.500} r="1.900" fill="#fff" />)}</>}
</>; };

const DRAWN: Record<Exclude<Art, 'layout'>, ComponentChildren> = {
  later: <>
    <G id="v1" a="#8fd3ff" b="#2563c9" /><G id="v2" a="#fff" b="#dbe9fb" up /><G id="v3" a="#ff8a73" b="#d92d3f" /><Ground y={57} r={23} />
    <path d="M5 16a5 5 0 0 1 5-5h12c5 0 8.500 1.800 10 5 1.500-3.200 5-5 10-5h12a5 5 0 0 1 5 5v31a5 5 0 0 1-5 5H42c-5 0-8 1-10 3.500C30 53 27 52 22 52H10a5 5 0 0 1-5-5Z" fill={on('v1')} />
    <path d="M10 15h12.500c5 0 8 2 9.500 5.500V50c-2.500-2.200-6-3-10-3H10Z" fill={on('v2')} /><path d="M54 15H41.500c-5 0-8 2-9.500 5.500V50c2.500-2.200 6-3 10-3h12Z" fill="#fff" /><path d="M32 20.500V50" stroke="#a9c4e6" stroke-width="1.600" />
    <path d="M15 24h11M15 31h11M15 38h7" stroke="#7fa3d1" stroke-width="2.800" stroke-linecap="round" /><path d="M39 11h11v23.500l-5.500-4.300-5.500 4.300Z" fill={on('v3')} /><Shine d="M40.500 12.400h8" />
  </>,
  tabs: <>
    <G id="w1" a="#a5b4fc" b="#4338ca" /><G id="w2" a="#fff" b="#dfe6ff" up /><G id="w3" a="#5eead4" b="#0f7f9c" /><Ground y={58} r={23} />
    <path d="M6 18a8 8 0 0 1 8-8h13a5 5 0 0 1 4.700 3.300L33 17h17a8 8 0 0 1 8 8v22a8 8 0 0 1-8 8H14a8 8 0 0 1-8-8Z" fill={on('w1')} /><path d="M35 14.500a4.500 4.500 0 0 1 4.300-4.500H46a5 5 0 0 1 4.700 3.300l.8 1.700Z" fill="#818cf8" /><Shine d="M14 11.400h12" />
    <rect x="11" y="22" width="42" height="28" rx="5" fill={on('w2')} /><circle cx="32" cy="36" r="11.500" fill={on('w3')} /><path d="M20.500 36h23M32 24.500c6.500 6.500 6.500 16.500 0 23M32 24.500c-6.500 6.500-6.500 16.500 0 23" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="1.900" /><Shine d="M25 28.500a10 10 0 0 1 7-2.600" o={0.7} />
  </>,
  source: <>
    <G id="u1" a="#6ee7b7" b="#0b7285" /><Ground y={56} r={24} /><rect x="5" y="10" width="54" height="44" rx="10" fill={on('u1')} /><Shine d="M15 11.200h34" /><rect x="10" y="20" width="44" height="29" rx="6" fill="#062f3a" fill-opacity=".78" />
    <circle cx="13" cy="15.400" r="1.900" fill="#fff" fill-opacity=".9" /><circle cx="19" cy="15.400" r="1.900" fill="#fff" fill-opacity=".6" />
    <path d="m23.500 27.500-7 7 7 7M40.500 27.500l7 7-7 7" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" /><path d="m35 25.500-6 18" stroke="#ffd23f" stroke-width="4" stroke-linecap="round" />
  </>,
  home: <>
    <G id="h1" a="#ff9a7a" b="#cf3a2b" /><G id="h2" a="#fff" b="#ffe3d3" up /><G id="h3" a="#5aa9ff" b="#1f4fc0" /><Ground y={57} r={22} />
    <path d="M43 12h6.500v13H43Z" fill="#a8331f" /><path d="M13 29 32 14l19 15v22a5 5 0 0 1-5 5H18a5 5 0 0 1-5-5Z" fill={on('h2')} />
    <path d="M29.300 8.200a4.400 4.400 0 0 1 5.400 0l23 18.300c3.300 2.700-.700 7.600-4 5L32 14.300 10.300 31.500c-3.300 2.600-7.300-2.300-4-5Z" fill={on('h1')} /><path d="M27 56V43.500a5 5 0 0 1 10 0V56Z" fill={on('h3')} /><circle cx="34.300" cy="49" r="1.200" fill="#ffd23f" /><circle cx="32" cy="29" r="4" fill="#ffd23f" />
  </>,
  notifications: <>
    <G id="n1" a="#ffe28a" b="#f08c00" /><G id="n2" a="#ffb648" b="#c25e00" /><Ground y={58} r={19} />
    <path d="M25 49h14a7 7 0 0 1-14 0Z" fill={on('n2')} /><circle cx="32" cy="9.500" r="4" fill={on('n2')} /><path d="M32 10c10.500 0 17 7.500 17 17.500 0 9 2 12.500 5.500 16 2.200 2.300 1 6.500-2.500 6.500H12c-3.500 0-4.700-4.200-2.500-6.500 3.500-3.500 5.500-7 5.500-16C15 17.500 21.500 10 32 10Z" fill={on('n1')} />
    <path d="M22 27c0-5 2.500-9 7-10.500" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="3.400" stroke-linecap="round" /><path d="M13.500 43.500h37" stroke="#a85700" stroke-opacity=".35" stroke-width="3" stroke-linecap="round" />
  </>,
  focus: <>
    <G id="z1" a="#c4a5ff" b="#5b2fd0" /><G id="z2" a="#fff" b="#e6dcff" up /><Ground y={58} r={20} /><circle cx="31" cy="33" r="24" fill={on('z1')} /><circle cx="31" cy="33" r="17.500" fill={on('z2')} /><circle cx="31" cy="33" r="11.500" fill={on('z1')} /><circle cx="31" cy="33" r="5" fill="#fff" />
    <path d="M31 33 50 14" stroke="#17242c" stroke-width="3.400" stroke-linecap="round" /><path d="m46 18 1-9 7-6 1.500 6.500L62 11l-6 7Z" fill="#ff6b5e" /><path d="m46 18 9.500-8.500L62 11l-6 7Z" fill="#c9302c" />
  </>,
  catalogue: <>
    <G id="y1" a="#7ee8a2" b="#0f8a57" /><Ground y={57} r={22} />
    <rect x="7" y="8" width="21" height="21" rx="7" fill="#5aa9ff" /><rect x="7" y="33" width="21" height="21" rx="7" fill="#ffb02e" /><rect x="33" y="8" width="21" height="21" rx="7" fill="#ff7a8f" /><Shine d="M13 9.300h9M39 9.300h9M13 34.300h9" />
    <circle cx="44.500" cy="43.500" r="14" fill={on('y1')} stroke="#fff" stroke-width="2.200" /><path d="M44.500 37v13M38 43.500h13" stroke="#fff" stroke-width="4.200" stroke-linecap="round" />
  </>,
  theme: <>
    <G id="i1" a="#fff1dc" b="#e2b27c" /><Ground y={57} r={22} /><path d="M32 7C17 7 5 17.500 5 31.500S16.500 56 30 56c5.500 0 7-3.500 5.500-7.300-1.700-4.500 1-8.700 6-8.700H50c5.500 0 9-3.500 9-9.500C59 17 47 7 32 7Z" fill={on('i1')} /><Shine d="M15 17c4-5 10-8 17-8" o={0.9} w={1.8} />
    <circle cx="17" cy="33" r="5" fill="#e0344f" /><circle cx="22" cy="20.500" r="5" fill="#ff9f1c" /><circle cx="36" cy="16.500" r="5" fill="#22b573" /><circle cx="48" cy="25" r="5" fill="#2f7ff0" /><circle cx="24" cy="45.500" r="4.600" fill="#8b5cf6" />
  </>,
  tasks: <>
    <G id="t1" a="#a7f3d0" b="#5fd3a7" /><G id="t2" a="#2fcf95" b="#077a55" />
    <Ground /><rect x="16" y="7" width="38" height="44" rx="9" fill={on('t1')} transform="rotate(8 35 29)" /><rect x="10" y="11" width="40" height="45" rx="9" fill={on('t2')} /><Shine d="M18 12.200h23" />
    {[22, 34, 46].map((y, i) => <g key={y}><circle cx="19.500" cy={y} r="4.600" fill="#fff" fill-opacity={i < 2 ? 1 : 0.38} />{i < 2 && <path d={`m17.200 ${y + 0.200} 1.800 1.800 3-3.400`} fill="none" stroke="#077a55" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" />}<path d={`M28.500 ${y}h${[14, 10, 13][i]}`} stroke="#fff" stroke-opacity={i < 2 ? 0.62 : 1} stroke-width="3.200" stroke-linecap="round" /></g>)}
  </>,
  jots: <>
    <G id="j1" a="#ffe98f" b="#f9b42d" /><G id="j2" a="#fff3bf" b="#e79a10" />
    <Ground /><path d="M15 9h34a5 5 0 0 1 5 5v26L39 55H15a5 5 0 0 1-5-5V14a5 5 0 0 1 5-5Z" fill={on('j1')} /><path d="M54 40H44a5 5 0 0 0-5 5v10Z" fill={on('j2')} /><Shine d="M16 10.200h32" o={0.8} />
    <path d="M18 21h22M18 29h15M18 37h10" stroke="#a65f00" stroke-opacity=".55" stroke-width="3" stroke-linecap="round" /><Pen x={33} y={44} k={1.05} />
  </>,
  downloads: <>
    <G id="d1" a="#7af0cf" b="#067a63" /><G id="d2" a="#ffffff" b="#c9f3e4" up /><G id="d3" a="#0a5f50" b="#064338" up /><Ground y={59} r={22} />
    <rect x="6" y="5" width="52" height="52" rx="15" fill={on('d1')} /><path d="M6.700 20A15 15 0 0 1 21 5.700h22A15 15 0 0 1 57.300 20c-9 6.500-41.600 6.500-50.600 0Z" fill="#fff" fill-opacity=".2" />
    <path d="M14 37.500h9.200c1.400 0 2.300.8 2.800 2 .9 2.300 3.200 3.500 6 3.500s5.100-1.200 6-3.500c.5-1.200 1.400-2 2.800-2H50v4.800a8.700 8.700 0 0 1-8.700 8.700H22.700a8.700 8.700 0 0 1-8.700-8.700Z" fill={on('d3')} /><Shine d="M14.800 38.300h8.200M41 38.300h8.200" o={0.5} />
    <path d="M28.700 12.500h6.600a1.700 1.700 0 0 1 1.700 1.700v9.300h4.300c1.900 0 2.800 2.200 1.500 3.600l-9.300 9.700a2.100 2.100 0 0 1-3 0l-9.300-9.700c-1.300-1.400-.4-3.600 1.500-3.600H27v-9.300a1.700 1.700 0 0 1 1.700-1.700Z" fill={on('d2')} /><Shine d="M29 14.600h6" o={0.9} />
  </>,
  clock: <>
    <G id="q1" a="#8fd3ff" b="#1f5fd0" /><G id="q2" a="#fff" b="#dfeafb" up /><G id="q3" a="#ffb648" b="#ef7d0e" /><Ground y={58} r={19} />
    <path d="M17 51 12.500 57M47 51l4.500 6" stroke="#17479f" stroke-width="4.600" stroke-linecap="round" /><path d="M8.500 20A9.500 9.500 0 0 1 22 7.500ZM55.500 20A9.500 9.500 0 0 0 42 7.500Z" fill={on('q3')} /><path d="M32 5v6" stroke="#17479f" stroke-width="4" stroke-linecap="round" />
    <circle cx="32" cy="34" r="23.500" fill={on('q1')} /><circle cx="32" cy="34" r="17.500" fill={on('q2')} /><Shine d="M15.500 23.500A20.500 20.500 0 0 1 32 13.500" w={1.8} />
    <path d="M32 20v2M32 46v2M18 34h2M44 34h2" stroke="#8aa9d6" stroke-width="2" stroke-linecap="round" /><path d="M32 24.500V34l6.500 4" fill="none" stroke="#17479f" stroke-width="3.400" stroke-linecap="round" stroke-linejoin="round" /><circle cx="32" cy="34" r="2" fill="#ef7d0e" />
  </>,
  count: <>
    <G id="k1" a="#ffd98a" b="#c26a1c" /><G id="k2" a="#eaf7ff" b="#9fd0ec" /><G id="k3" a="#ffb648" b="#ef7d0e" /><Ground y={58} r={18} />
    <path d="M18 13h28v6c0 6.500-5 9.500-9 12.500v1C41 35.500 46 38.500 46 45v7H18v-7c0-6.500 5-9.500 9-12.500v-1C23 28.500 18 25.500 18 19Z" fill={on('k2')} />
    <path d="M22 20.500h20c-.8 4.200-4.300 6.300-7.300 8.500-1.200.9-2.200 1.600-2.700 2.500-.5-.9-1.500-1.600-2.700-2.500-3-2.200-6.500-4.300-7.300-8.500ZM21.500 50v-3c0-4.500 6-7 10.500-9 4.500 2 10.500 4.500 10.500 9v3Z" fill={on('k3')} /><path d="M32 31v8" stroke="#ef7d0e" stroke-width="1.900" stroke-linecap="round" />
    <rect x="13" y="7" width="38" height="7.500" rx="3.700" fill={on('k1')} /><rect x="13" y="50" width="38" height="7.500" rx="3.700" fill={on('k1')} /><Shine d="M18 8.400h28M18 51.400h28" /><path d="M22 18v2c.4 2.600 1.600 4.300 3.200 5.700" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="2.200" stroke-linecap="round" />
  </>,
  timer: <>
    <radialGradient id="art-p1" cx=".34" cy=".26" r=".85"><stop stop-color="#ff9a7a" /><stop offset=".45" stop-color="#f0452f" /><stop offset="1" stop-color="#a8161d" /></radialGradient><G id="p2" a="#6fd36a" b="#1d7f3a" />
    <Ground y={58} r={19} /><path d="M32 14c14 0 23 8.500 23 21S46 57 32 57 9 47.500 9 35s9-21 23-21Z" fill={on('p1')} /><path d="M32 17.500c-3-5-8.500-6.500-14-5 2.500 1.500 4 3 5 5.500-2 .500-4 2-5 4 4-.500 7 0 9 2.500 1-2.500 2.500-4 5-5 2.500 1 4 2.500 5 5 2-2.500 5-3 9-2.500-1-2-3-3.500-5-4 1-2.500 2.500-4 5-5.500-5.500-1.500-11 0-14 5Z" fill={on('p2')} /><path d="M32 17c0-4 1-7 4-10" fill="none" stroke="#1d7f3a" stroke-width="3.400" stroke-linecap="round" />
    <circle cx="32" cy="38" r="12.500" fill="#fff" fill-opacity=".96" /><path d="M32 31v7l5 3.200" fill="none" stroke="#a8161d" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" /><path d="M32 28v1.300M32 46.700V48M22 38h1.300M40.700 38H42" stroke="#e8aaa2" stroke-width="1.800" stroke-linecap="round" />
  </>,
  typing: <>
    <G id="k1" a="#a78bfa" b="#5b2fd0" /><G id="k2" a="#fff" b="#ddd3ff" up />
    <Ground y={54} r={26} /><rect x="4" y="16" width="56" height="35" rx="8" fill="#3d1d99" /><rect x="4" y="13" width="56" height="35" rx="8" fill={on('k1')} /><Shine d="M12 14.200h40" />
    {[[10, 19], [19, 19], [28, 19], [37, 19], [46, 19], [10, 28], [19, 28], [28, 28], [37, 28], [46, 28]].map(([x, y], i) => <g key={i}><rect x={x} y={y! + 1.500} width="7.500" height="7" rx="2" fill="#2f1480" fill-opacity=".5" /><rect x={x} y={y} width="7.500" height="7" rx="2" fill={i === 3 ? '#ffd23f' : i === 6 ? '#ff8fab' : on('k2')} /></g>)}
    <rect x="19" y="38.500" width="25.500" height="6" rx="2" fill="#2f1480" fill-opacity=".5" /><rect x="19" y="37" width="25.500" height="6" rx="2" fill={on('k2')} />
  </>,
  games: <>
    <G id="g1" a="#7aa2ff" b="#3730a3" /><Ground y={54} r={24} />
    <path d="M19 15h26c8 0 12.500 5 14 13l2.300 14.500c1.200 8-7.300 12-12.300 6L43.500 42h-23L15 48.500c-5 6-13.500 2-12.300-6L5 28c1.500-8 6-13 14-13Z" fill={on('g1')} /><Shine d="M19 16.300h26c4 0 7 1.500 9.300 4.300" />
    <path d="M20 22.500v10M15 27.500h10" stroke="#fff" stroke-width="4.200" stroke-linecap="round" /><circle cx="44" cy="22" r="3" fill="#ffd23f" /><circle cx="49.500" cy="27.500" r="3" fill="#ff6b8b" /><circle cx="38.500" cy="27.500" r="3" fill="#4ade80" /><circle cx="44" cy="33" r="3" fill="#7dd3fc" />
  </>,
  shot: <>
    <G id="s1" a="#56687a" b="#1b2733" /><G id="s2" a="#8a9bab" b="#4b5b6b" /><radialGradient id="art-s3" cx=".35" cy=".3" r=".8"><stop stop-color="#a5f3fc" /><stop offset=".4" stop-color="#2b8be0" /><stop offset="1" stop-color="#172554" /></radialGradient>
    <Ground y={55} r={24} /><path d="M22 16l3-5a4 4 0 0 1 3.500-2h7a4 4 0 0 1 3.500 2l3 5Z" fill={on('s2')} /><rect x="5" y="15" width="54" height="38" rx="9" fill={on('s1')} /><path d="M5 25h54v5H5z" fill="#fff" fill-opacity=".1" /><Shine d="M13 16.300h38" o={0.4} />
    <circle cx="32" cy="35" r="14.500" fill="#e9eef3" /><circle cx="32" cy="35" r="11.500" fill={on('s3')} /><circle cx="28" cy="31" r="3" fill="#fff" fill-opacity=".85" /><circle cx="36" cy="39.500" r="1.500" fill="#fff" fill-opacity=".5" /><rect x="47" y="19.500" width="7" height="4.500" rx="1.800" fill="#ffd23f" /><circle cx="13" cy="21.500" r="2.200" fill="#ff5a5f" />
  </>,
  record: <>
    <G id="rc1" a="#ff8a8f" b="#c8143c" /><G id="rc2" a="#4b6072" b="#1a2530" /><G id="rc3" a="#8a9bab" b="#42525f" /><Ground y={55} r={24} />
    <path d="M43 27l13-7a3 3 0 0 1 4 2.700v20.600a3 3 0 0 1-4 2.700l-13-7Z" fill={on('rc3')} /><rect x="4" y="14" width="43" height="38" rx="10" fill={on('rc2')} /><Shine d="M13 15.300h25" o={0.4} />
    <circle cx="25" cy="33" r="13" fill="#e9eef3" /><circle cx="25" cy="33" r="9.500" fill={on('rc1')} /><circle cx="21.500" cy="29.500" r="2.600" fill="#fff" fill-opacity=".75" />
  </>,
  pdf: <>
    <G id="d1" a="#ff7a6b" b="#c4161c" /><G id="d2" a="#ffd3cc" b="#ff9d92" /><Ground />
    <path d="M17 6h21l14 14v31a5 5 0 0 1-5 5H17a5 5 0 0 1-5-5V11a5 5 0 0 1 5-5Z" fill={on('d1')} /><path d="M38 6l14 14H42a4 4 0 0 1-4-4Z" fill={on('d2')} /><Shine d="M18 7.200h18" />
    <path d="M20 22h11M20 29h17" stroke="#fff" stroke-opacity=".6" stroke-width="3" stroke-linecap="round" /><path d="M19 46c4-8 7-10 8-8s-3 8-.500 8 4-6 6-6 .500 5 3 5" fill="none" stroke="#fff" stroke-width="2.800" stroke-linecap="round" /><Pen x={39} y={45} k={0.95} a="#475569" b="#0f172a" />
  </>,
  print: <>
    <G id="r1" a="#8fb4cf" b="#33566f" /><G id="r2" a="#fff" b="#dbe7ef" up /><Ground y={57} r={23} />
    <path d="M17 7h30v18H17z" fill={on('r2')} /><path d="M22 13h20M22 18.500h13" stroke="#8fa5b5" stroke-width="2.400" stroke-linecap="round" /><rect x="6" y="21" width="52" height="25" rx="7" fill={on('r1')} /><Shine d="M13 22.200h38" /><rect x="13" y="35" width="38" height="4" rx="2" fill="#18303f" fill-opacity=".55" />
    <path d="M16 38h32v15a3 3 0 0 1-3 3H19a3 3 0 0 1-3-3Z" fill={on('r2')} /><path d="M22 45h20M22 50h11" stroke="#1f9e8a" stroke-width="2.600" stroke-linecap="round" /><circle cx="50.500" cy="28.500" r="2.300" fill="#7ef0a8" /><circle cx="43.500" cy="28.500" r="2.300" fill="#ffd23f" />
  </>,
  qr: <>
    <G id="q1" a="#1f7fae" b="#0a3f5c" /><Ground /><rect x="8" y="7" width="48" height="48" rx="11" fill={on('q1')} /><Shine d="M18 8.200h28" /><rect x="13" y="12" width="38" height="38" rx="6" fill="#fff" />
    {[[17, 16], [36, 16], [17, 35]].map(([x, y]) => <g key={`${x} ${y}`}><rect x={x! + 1.200} y={y! + 1.200} width="8.600" height="8.600" rx="2.600" fill="none" stroke="#0a3f5c" stroke-width="2.400" /><rect x={x! + 3.900} y={y! + 3.900} width="3.200" height="3.200" rx="1" fill="#0a3f5c" /></g>)}
    <path d="M31 17v4M31 25v3M17 31h4M25 31h3M31 45v1M35.500 31h2M43 31h4M37 37h3M46 36v4M36 45h3M44 45.500h3M41 41h.01" stroke="#1f7fae" stroke-width="3" stroke-linecap="round" /><rect x="27.500" y="26.500" width="9" height="9" rx="2.800" fill="#ffd23f" stroke="#fff" stroke-width="1.600" />
  </>,
  calc: <>
    <G id="c1" a="#4b5a68" b="#17212b" /><G id="c2" a="#c9f5d8" b="#7fdca4" /><G id="c3" a="#ffb648" b="#f0780b" /><Ground r={18} />
    <rect x="12" y="6" width="40" height="50" rx="9" fill={on('c1')} /><Shine d="M20 7.200h24" o={0.4} /><rect x="17" y="11" width="30" height="12" rx="4" fill={on('c2')} /><path d="M34 19.500h2M39 14.500v5M43 14.500v5" stroke="#0f5132" stroke-width="2.200" stroke-linecap="round" />
    {[27.500, 36, 44.500].map((y) => [17, 25.200, 33.400].map((x) => <rect key={`${x} ${y}`} x={x} y={y} width="6.200" height="6.200" rx="2.100" fill="#e8eef3" />))}<rect x="41.600" y="27.500" width="6.200" height="6.200" rx="2.100" fill="#7dd3fc" /><rect x="41.600" y="36" width="6.200" height="14.700" rx="2.600" fill={on('c3')} />
  </>,
  draw: <>
    <G id="w1" a="#fff" b="#e4e9f4" up /><G id="w2" a="#ff5fa2" b="#ff9a3c" /><Ground r={22} />
    <rect x="7" y="9" width="50" height="46" rx="9" fill="#a3b1cc" /><rect x="7" y="7" width="50" height="46" rx="9" fill={on('w1')} />
    <path d="M14 41c4-17 11-23 16-19s-6 17 1 18 9-8 13-10" fill="none" stroke={on('w2')} stroke-width="5.400" stroke-linecap="round" /><circle cx="17" cy="16" r="3.400" fill="#3b82f6" /><circle cx="26" cy="14" r="2.400" fill="#22c55e" />
    <g transform="translate(43 32) rotate(42)"><path d="M-3-24a3 3 0 0 1 6 0l1 14h-8Z" fill="#7c4a21" /><path d="M0-27a3 3 0 0 1 3 3l1 14H0Z" fill="#5a3212" /><path d="M-4.400-10.500h8.800v5h-8.800z" fill="#d6dee6" /><path d="M-4.200-5.500h8.400C4.600 0 2 1 0 6-2 1-4.600 0-4.200-5.500Z" fill="#ff7a55" /></g>
  </>,
  docs: <>
    <G id="m1" a="#38c6d4" b="#0b5f78" /><Ground y={54} r={24} /><rect x="4" y="12" width="56" height="39" rx="9" fill={on('m1')} /><Shine d="M12 13.200h40" /><rect x="9" y="17" width="46" height="29" rx="5" fill="#06384a" fill-opacity=".42" />
    <path d="M15 40V24l6.500 8 6.500-8v16" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" /><path d="M42 23.500v13" stroke="#ffd23f" stroke-width="4" stroke-linecap="round" /><path d="m35.500 33 6.500 7 6.500-7" fill="none" stroke="#ffd23f" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" />
  </>,
  json: <>
    <G id="x1" a="#3a4763" b="#10182b" /><Ground /><rect x="7" y="8" width="50" height="47" rx="10" fill={on('x1')} /><Shine d="M17 9.200h30" o={0.4} /><circle cx="14.500" cy="15" r="1.800" fill="#ff6b6b" /><circle cx="20" cy="15" r="1.800" fill="#ffd23f" /><circle cx="25.500" cy="15" r="1.800" fill="#4ade80" />
    <path d="M24 23c-4 0-5 1.500-5 4.500S18.500 34 15 35c3.500 1 4 4 4 7s1 5 5 5" fill="none" stroke="#7dd3fc" stroke-width="3.400" stroke-linecap="round" stroke-linejoin="round" /><path d="M40 23c4 0 5 1.500 5 4.500S45.500 34 49 35c-3.500 1-4 4-4 7s-1 5-5 5" fill="none" stroke="#7dd3fc" stroke-width="3.400" stroke-linecap="round" stroke-linejoin="round" />
    <path d="M27 29.500h4" stroke="#ff8fab" stroke-width="3" stroke-linecap="round" /><path d="M35 29.500h2.500" stroke="#ffd23f" stroke-width="3" stroke-linecap="round" /><path d="M27 35.500h3" stroke="#ff8fab" stroke-width="3" stroke-linecap="round" /><path d="M34 35.500h3" stroke="#6ee7b7" stroke-width="3" stroke-linecap="round" /><path d="M27 41.500h5" stroke="#ff8fab" stroke-width="3" stroke-linecap="round" /><path d="M36 41.500h1" stroke="#c4b5fd" stroke-width="3" stroke-linecap="round" />
  </>,
  seo: <>
    <G id="e1" a="#fff" b="#dfeaf5" up /><G id="e2" a="#60d394" b="#0f8a57" up /><G id="e3" a="#5b8cff" b="#1d3fb8" /><G id="e4" a="#ffc64a" b="#f08c00" up /><Ground r={22} />
    <rect x="6" y="10" width="46" height="44" rx="9" fill="#a9bed3" /><rect x="6" y="8" width="46" height="44" rx="9" fill={on('e1')} /><rect x="13" y="32" width="6.500" height="13" rx="2.200" fill={on('e4')} /><rect x="23" y="25" width="6.500" height="20" rx="2.200" fill={on('e2')} /><path d="m13 24 8-7 6 4 9-8" fill="none" stroke="#1d3fb8" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
    <path d="m48 46 8 8" stroke="#172b6b" stroke-width="7" stroke-linecap="round" /><circle cx="41" cy="37" r="12.500" fill={on('e3')} /><circle cx="41" cy="37" r="8.600" fill="#e8f3ff" /><path d="m37 37 3 3 5.500-6" fill="none" stroke="#0f8a57" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" /><Shine d="M32 31.500a10.500 10.500 0 0 1 6.500-5" o={0.7} />
  </>,
  preview: <>
    <G id="p1" a="#fff" b="#dfeaf5" up /><G id="p2" a="#7dd3fc" b="#2563eb" up /><G id="p3" a="#4ade80" b="#0f8a57" /><Ground r={22} />
    <rect x="6" y="9" width="44" height="45" rx="9" fill="#a9bed3" /><rect x="6" y="7" width="44" height="45" rx="9" fill={on('p1')} /><rect x="11" y="12" width="34" height="19" rx="5" fill={on('p2')} /><circle cx="19" cy="18.500" r="3" fill="#fde68a" /><path d="m11 28 9-7 7 5 6-5 12 8v-1a5 5 0 0 1-5 3H16a5 5 0 0 1-5-3z" fill="#fff" fill-opacity=".85" />
    <path d="M13 37h22M13 44h13" stroke="#64748b" stroke-width="3.200" stroke-linecap="round" /><circle cx="47" cy="45" r="12" fill={on('p3')} /><path d="M41.500 48.500c.5-5 3.500-6.500 9-6.500M47.500 38.500l3.500 3.500-3.500 3.500" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
  </>,
  convert: <>
    <G id="v1" a="#ffc64a" b="#f0780b" /><G id="v2" a="#34d3c1" b="#0b6f74" /><Ground r={22} />
    <circle cx="23" cy="25" r="18" fill={on('v1')} /><Shine d="M10.500 18a14.500 14.500 0 0 1 12.500-8.500" w={1.8} /><path d="M23 15v20M28 18.500c-1.500-1.600-9.500-2.500-9.500 2 0 4.800 10 2.300 10 7.200 0 4.600-8.500 4-10.500 1.600" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" />
    <circle cx="43" cy="41" r="16.500" fill="#fff" /><circle cx="43" cy="41" r="14.500" fill={on('v2')} /><path d="M43 32.500V41l6 3.500" fill="none" stroke="#fff" stroke-width="3.200" stroke-linecap="round" stroke-linejoin="round" />
  </>,
  image: <>
    <G id="k1" a="#c4b5fd" b="#6d28d9" /><G id="k2" a="#fff" b="#eee7ff" up /><G id="k3" a="#4ade80" b="#0f8a57" up /><Ground r={22} />
    <rect x="6" y="9" width="47" height="42" rx="9" fill={on('k1')} /><Shine d="M15 10.200h29" /><rect x="11" y="14" width="37" height="32" rx="5" fill={on('k2')} /><circle cx="21" cy="23" r="4" fill="#ffb648" /><path d="m11 42 11-12 8 8 6-6 12 11a5 5 0 0 1-5 3H16a5 5 0 0 1-5-4z" fill={on('k3')} />
    <path d="M60 60H47M60 60V47M60 60 47.500 47.500" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" /><path d="M59 59H48.500M59 59V48.500M59 59 48 48" stroke="#4c1d95" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" />
  </>,
  ai: <>
    <G id="ai1" a="#a5f3fc" b="#0e7490" /><G id="ai2" a="#fff" b="#dff3f7" up /><G id="ai3" a="#fde047" b="#f59e0b" /><Ground r={20} />
    <path d="M14 7h32a9 9 0 0 1 9 9v20a9 9 0 0 1-9 9H30L17 56V45h-3a9 9 0 0 1-9-9V16a9 9 0 0 1 9-9z" fill={on('ai1')} /><Shine d="M15 8.500h29" />
    <path d="M28 13.500c1.600 7.600 4.900 10.900 12.500 12.500C32.900 27.600 29.600 30.900 28 38.500 26.400 30.900 23.100 27.600 15.500 26 23.100 24.400 26.400 21.100 28 13.500z" fill={on('ai2')} />
    <path d="M49 39c1 5 3 7 8 8-5 1-7 3-8 8-1-5-3-7-8-8 5-1 7-3 8-8z" fill={on('ai3')} stroke="#fff" stroke-width="1.600" stroke-linejoin="round" />
  </>,
  mail: <>
    <G id="m1" a="#fff" b="#dbe7f3" up /><G id="m2" a="#38bdf8" b="#1d4ed8" /><G id="m3" a="#fb7185" b="#be123c" /><Ground r={22} />
    <rect x="5" y="13" width="54" height="40" rx="8" fill={on('m2')} /><path d="M9 19a4 4 0 0 1 4-4h38a4 4 0 0 1 4 4L32 38z" fill={on('m1')} stroke="#a9bed3" stroke-width="1.200" stroke-linejoin="round" /><path d="M7 50 25 33M57 50 39 33" stroke="#fff" stroke-opacity=".6" stroke-width="2.400" stroke-linecap="round" />
    <circle cx="50" cy="16" r="9" fill={on('m3')} /><path d="M50 20.500v-9M46.500 15l3.500-3.500 3.500 3.500" fill="none" stroke="#fff" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round" />
  </>,
  bills: <>
    <G id="n1" a="#fff" b="#e4ebf2" up /><G id="n2" a="#38bdf8" b="#0b5f78" /><G id="n3" a="#4ade80" b="#0f8a57" /><Ground r={19} />
    <path d="M12 8a4 4 0 0 1 4-4h28a4 4 0 0 1 4 4v47l-6-4.500-6 4.500-6-4.500-6 4.500-6-4.500-6 4.500z" fill={on('n1')} stroke="#a9bed3" stroke-width="1.200" /><rect x="17" y="10" width="11" height="9" rx="3" fill={on('n2')} /><path d="M35 12h8M37 17h6" stroke="#94a3b8" stroke-width="2.600" stroke-linecap="round" />
    <path d="M18 26h14M18 32h10M18 38h12M40 26h3M40 32h3M40 38h3" stroke="#64748b" stroke-width="2.800" stroke-linecap="round" /><circle cx="48" cy="44" r="11.500" fill={on('n3')} /><path d="m42.500 44.500 4 4 7-8" fill="none" stroke="#fff" stroke-width="3.400" stroke-linecap="round" stroke-linejoin="round" />
  </>,
  money: <>
    <G id="y2" a="#34d399" b="#047857" /><G id="y3" a="#ffe08a" b="#f59f00" /><G id="y4" a="#a7f3d0" b="#34d399" up /><Ground r={22} />
    <path d="M12 17 42 7a4 4 0 0 1 5 2.600L50 19Z" fill={on('y4')} /><path d="m21 17.500 20-6.700" stroke="#047857" stroke-opacity=".45" stroke-width="2.400" stroke-linecap="round" /><rect x="6" y="16" width="50" height="39" rx="9" fill={on('y2')} /><Shine d="M15 17.200h32" />
    <path d="M59 30H45a6.500 6.500 0 0 0 0 13h14a2 2 0 0 0 2-2v-9a2 2 0 0 0-2-2Z" fill="#065f46" /><circle cx="46" cy="36.500" r="2.800" fill="#fff" />
    <circle cx="20" cy="42" r="10.500" fill={on('y3')} /><circle cx="20" cy="42" r="6.800" fill="none" stroke="#b45309" stroke-opacity=".55" stroke-width="1.600" /><path d="M20 38.300v7.400M17.300 40.300h5.400" stroke="#b45309" stroke-width="2.200" stroke-linecap="round" />
  </>,
  words: <>
    <G id="z1" a="#c4b5fd" b="#6d28d9" /><G id="z2" a="#fff" b="#ede9fe" up /><G id="z3" a="#fde68a" b="#f59e0b" /><Ground r={22} />
    <rect x="6" y="10" width="40" height="34" rx="8" fill={on('z1')} /><Shine d="M14 11.200h24" /><circle cx="17" cy="21" r="4" fill={on('z3')} /><path d="m6 37 11-10 9 8 6-5 14 11v-1a8 8 0 0 1-8 4H14a8 8 0 0 1-8-7Z" fill="#4c1d95" fill-opacity=".55" />
    <rect x="25" y="26" width="33" height="29" rx="8" fill={on('z2')} stroke="#c4b5fd" stroke-width="1.200" /><path d="M32 33.500h12M38 33.500v15M34.500 48.500h7" stroke="#5b21b6" stroke-width="3.400" stroke-linecap="round" /><path d="M48 39h5M48 44h5M48 49h3" stroke="#a78bfa" stroke-width="2.600" stroke-linecap="round" />
  </>,
  calendar: <>
    <G id="d7" a="#fff" b="#e0f2fe" up /><G id="d8" a="#fb7185" b="#e11d48" /><Ground r={21} />
    <rect x="9" y="12" width="46" height="43" rx="10" fill={on('d7')} stroke="#bae6fd" stroke-width="1.200" /><path d="M9 26v-4a10 10 0 0 1 10-10h26a10 10 0 0 1 10 10v4Z" fill={on('d8')} /><Shine d="M19 13.400h26" /><path d="M21 7v9M43 7v9" stroke="#9f1239" stroke-width="4.400" stroke-linecap="round" />
    <path d="M18 34h5M29.500 34h5M41 34h5M18 44h5" stroke="#7dd3fc" stroke-width="5" stroke-linecap="round" /><rect x="27" y="38.500" width="20" height="11" rx="5" fill="#0ea5e9" />
  </>,
  files: <>
    <G id="f7" a="#7dd3fc" b="#0369a1" /><G id="f8" a="#fff" b="#e0f2fe" up /><G id="f9" a="#fcd34d" b="#f59e0b" /><Ground r={22} />
    <path d="M7 19a7 7 0 0 1 7-7h11l6 6h19a7 7 0 0 1 7 7v4H7Z" fill="#075985" /><rect x="15" y="15" width="34" height="26" rx="5" fill={on('f8')} /><path d="M21 22h16M21 28h10" stroke="#7dd3fc" stroke-width="3" stroke-linecap="round" />
    <path d="M7 27h50v19a8 8 0 0 1-8 8H15a8 8 0 0 1-8-8Z" fill={on('f7')} /><Shine d="M9 28.200h46" /><rect x="26" y="39" width="12" height="9" rx="2.500" fill={on('f9')} /><path d="M28.500 39v-2.500a3.500 3.500 0 0 1 7 0V39" fill="none" stroke="#fde68a" stroke-width="2.200" />
  </>,
  contacts: <>
    <G id="k7" a="#fda4af" b="#e11d48" /><G id="k8" a="#fff" b="#ffe4e6" up /><Ground r={19} />
    <rect x="11" y="6" width="42" height="50" rx="9" fill={on('k7')} /><Shine d="M20 7.200h24" /><rect x="17" y="13" width="30" height="36" rx="6" fill={on('k8')} /><circle cx="32" cy="25.500" r="6.200" fill="#e11d48" /><path d="M21.500 43c.8-6.200 5-9.500 10.500-9.500S41.700 36.800 42.500 43Z" fill="#e11d48" />
    <path d="M7 17h7M7 31h7M7 45h7" stroke="#881337" stroke-width="4" stroke-linecap="round" /><path d="M53 15h4v8h-4zM53 27h4v8h-4z" fill="#fbbf24" /><path d="M53 39h4v8h-4z" fill="#38bdf8" />
  </>,
  api: <>
    <G id="q7" a="#5eead4" b="#0f766e" /><G id="q8" a="#fdba74" b="#ea580c" /><Ground r={22} />
    <path d="M22 12h-3a6 6 0 0 0-6 6v8c0 4-2.500 6-6 6 3.500 0 6 2 6 6v8a6 6 0 0 0 6 6h3" fill="none" stroke={on('q7')} stroke-width="6" stroke-linecap="round" stroke-linejoin="round" /><path d="M42 12h3a6 6 0 0 1 6 6v8c0 4 2.500 6 6 6-3.500 0-6 2-6 6v8a6 6 0 0 1-6 6h-3" fill="none" stroke={on('q7')} stroke-width="6" stroke-linecap="round" stroke-linejoin="round" />
    <path d="M22 27h17M33.500 20.500 40 27l-6.500 6.500" fill="none" stroke={on('q8')} stroke-width="5" stroke-linecap="round" stroke-linejoin="round" /><path d="M42 40H26M31 35l-5 5 5 5" fill="none" stroke="#0f766e" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" />
  </>,
  devkit: <>
    <G id="h1" a="#475569" b="#0f172a" /><G id="h2" a="#fb923c" b="#dc2626" /><Ground r={22} />
    <path d="M23 18v-4a6 6 0 0 1 6-6h6a6 6 0 0 1 6 6v4" fill="none" stroke="#7f1d1d" stroke-width="5" /><rect x="6" y="16" width="52" height="39" rx="9" fill={on('h2')} /><Shine d="M15 17.200h34" /><rect x="6" y="31" width="52" height="24" rx="9" fill={on('h1')} />
    <path d="m21 37-6 6 6 6M43 37l6 6-6 6M35 36l-6 14" fill="none" stroke="#7dd3fc" stroke-width="3.600" stroke-linecap="round" stroke-linejoin="round" /><rect x="27.500" y="27" width="9" height="7" rx="2.500" fill="#ffd23f" />
  </>,
  fill: <>
    <G id="f1" a="#ffb3d1" b="#db2777" /><G id="f2" a="#fff7c2" b="#ffc42e" /><Ground r={22} /><rect x="7" y="12" width="44" height="43" rx="9" fill={on('f1')} /><Shine d="M16 13.200h26" />
    <rect x="13" y="19" width="32" height="8.500" rx="3.500" fill="#fff" /><path d="M17.500 23.200h13" stroke="#db2777" stroke-width="2.600" stroke-linecap="round" /><rect x="13" y="31" width="32" height="8.500" rx="3.500" fill="#fff" /><path d="M17.500 35.200h8" stroke="#db2777" stroke-width="2.600" stroke-linecap="round" /><rect x="13" y="43" width="15" height="7" rx="3.500" fill="#7a1145" />
    <path d="m33 50 13.500-19" stroke="#3b1d5e" stroke-width="5" stroke-linecap="round" /><path d="m43.700 35 2.800-4" stroke="#fff" stroke-width="5" stroke-linecap="round" /><path d="M50 9c1.500 7.500 3.500 9.500 11 11-7.500 1.500-9.500 3.500-11 11-1.500-7.500-3.500-9.500-11-11 7.500-1.500 9.500-3.500 11-11Z" fill={on('f2')} stroke="#fff" stroke-width="1.400" stroke-linejoin="round" />
  </>,
  pass: <>
    <G id="o1" a="#ffe08a" b="#f59f00" /><G id="o2" a="#8b7bff" b="#3f2bb8" /><G id="o3" a="#e9e4ff" b="#b3a5ff" up /><Ground r={21} />
    <path d="M20 27v-7a12 12 0 0 1 24 0v7" fill="none" stroke={on('o3')} stroke-width="6" stroke-linecap="round" /><rect x="9" y="25" width="46" height="31" rx="10" fill={on('o2')} /><Shine d="M18 26.400h28" />
    <circle cx="23" cy="40.500" r="8" fill={on('o1')} /><circle cx="23" cy="40.500" r="3" fill="#3f2bb8" /><path d="M30 40.500h18M43 40.500v6M48 40.500v4.500" fill="none" stroke={on('o1')} stroke-width="4.400" stroke-linecap="round" stroke-linejoin="round" /><path d="M31 39.700h15" stroke="#fff" stroke-opacity=".6" stroke-width="1.100" stroke-linecap="round" />
  </>,
  ads: <>
    <G id="b1" a="#5eead4" b="#0f766e" /><G id="b2" a="#0f9488" b="#064e49" /><Ground r={16} />
    <path d="M32 5l21 7v17c0 14-9 23-21 28C20 52 11 43 11 29V12Z" fill={on('b1')} /><path d="M32 5l21 7v17c0 14-9 23-21 28Z" fill={on('b2')} fill-opacity=".55" /><Shine d="M13.500 13 32 6.600l18.500 6.200" o={0.6} />
    <circle cx="32" cy="30" r="12" fill="none" stroke="#fff" stroke-width="4.600" /><path d="m24 38 16-16" stroke="#fff" stroke-width="4.600" />
  </>,
};

export const Drawing = ({ of, size = 56, side = 'left', off = false }: { of: Art; size?: number; /** Where the apps are listed, for that of the layout */ side?: Edge | null | undefined; /** Struck through */ off?: boolean }) => <svg class="drawing" aria-hidden="true" width={size} height={size} viewBox="0 0 64 64" fill="none">{of === 'layout' ? <Layout side={side ?? 'none'} /> : DRAWN[of]}{off && <><path d="M10 9 55 54" stroke="#fff" stroke-width="10" stroke-linecap="round" /><path d="M10 9 55 54" stroke="#cc3340" stroke-width="5.500" stroke-linecap="round" /></>}</svg>;

/** Lines for what is a command and not a tool, on a field of 18 by 18 */
const SIGNS = {
  warn: 'M9 2.800 16 15H2zM9 7.200v3.600M9 12.900v.1',
  lock: 'M4.300 8h9.400v6.800H4.300zM6 8V6a3 3 0 0 1 6 0v2',
  home: 'M2.800 8.600 9 3.200l6.200 5.400M4.600 7.400v7.400h8.800V7.400', workspace: 'M2.500 6.500h13v8h-13zM2.500 6.500v-3h5l1.500 3', person: 'M9 9.200a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM3.500 15.200c.6-2.800 2.600-4.200 5.500-4.200s4.900 1.400 5.500 4.200', play: 'M6 3.800v10.400l8-5.200z', focus: 'M9 2.500a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13ZM9 6.700a2.300 2.300 0 1 0 0 4.600 2.300 2.300 0 0 0 0-4.600Z', add: 'M9 3.500v11M3.500 9h11',
  pip: 'M2.500 3.500h13v11h-13zM9 9h4.500v3.500H9z',
  back: 'M11 4 6 9l5 5', reload: 'M14 6.500A5.500 5.500 0 1 0 14.500 10M14.500 3v4h-4', split: 'M3 3.500h12v11H3zM9 3.500v11', moon: 'M14.800 10.800A6.300 6.300 0 0 1 7.200 3.200a6.300 6.300 0 1 0 7.600 7.600Z', sun: 'M9 6.200a2.800 2.800 0 1 0 0 5.600 2.800 2.800 0 0 0 0-5.600ZM9 2v1.200M9 14.800V16M2 9h1.200M14.800 9H16M4 4l.9.900M13.100 13.100l.9.900M14 4l-.9.900M4.900 13.100 4 14', settings: 'M3 5.500h6M13 5.500h2M3 12.500h2M9 12.500h6M11 3.600a1.900 1.900 0 1 0 0 3.800 1.900 1.900 0 0 0 0-3.800ZM7 10.600a1.900 1.900 0 1 0 0 3.800 1.900 1.900 0 0 0 0-3.800Z',
  code: 'm6.500 5-4 4 4 4M11.500 5l4 4-4 4M10 3.500l-2 11', clear: 'M3.500 5h11M7 5V3.200h4V5M5 5l.7 9.800h6.600L13 5', link: 'M7.500 10.500l3-3M8 5.300l1.600-1.600a3.100 3.100 0 0 1 4.700 4.700L12.700 10M10 12.700l-1.600 1.600a3.100 3.100 0 0 1-4.700-4.700L5.300 8', out: 'M7.500 4H4v10h10v-3.500M10 3.500h4.500V8M14.500 3.500 8.500 9.500', quiet: 'M5 8a4 4 0 0 1 6.500-3.200M13 8c0 3 1 4 1 4H7M7.500 14.500a1.700 1.700 0 0 0 3 0M3 3l12 12', bell: 'M5 7.500a4 4 0 0 1 8 0c0 3.500 1.200 4.500 1.200 4.500H3.800S5 11 5 7.500ZM7.500 14.500a1.700 1.700 0 0 0 3 0',
  palette: 'M9 2.700a6.300 6.300 0 1 0 0 12.600c1.300 0 1.600-.8 1.300-1.700-.4-1.200.3-2.100 1.500-2.100h1.500c1.300 0 2-.8 2-2.300 0-3.700-2.800-6.500-6.300-6.500ZM5.500 9h.01M7.200 5.900h.01M10.800 5.900h.01', layout: 'M3 3.500h12v11H3zM7 3.500v11', bar: 'M3 3.500h12v11H3zM3 7h12M11 5.300h.01M13 5.300h.01', left: 'M3 3.500h12v11H3zM6.700 3.500v11M4.900 6.500h.01M4.900 9h.01', right: 'M3 3.500h12v11H3zM11.300 3.500v11M13.100 6.500h.01M13.100 9h.01', top: 'M3 3.500h12v11H3zM3 7h12M5.500 5.300h.01M8 5.300h.01', bottom: 'M3 3.500h12v11H3zM3 11h12M5.500 12.800h.01M8 12.800h.01', names: 'M3 5h2.500M3 9h2.500M3 13h2.500M8.500 5H15M8.500 9H15M8.500 13H13',
  larger: 'M7.500 3a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9ZM11 11l4 4M7.500 5.500v4M5.500 7.500h4', smaller: 'M7.500 3a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9ZM11 11l4 4M5.500 7.500h4', share: 'M9 11V3M6 5.500 9 2.700l3 2.800M4.500 8.500v6h9v-6', open: 'M9 3v8M6 8.300 9 11l3-2.700M4.500 10v4.500h9V10', sync: 'M14.800 7.500A6 6 0 0 0 4 5.500M3.200 10.500A6 6 0 0 0 14 12.500M4 2.700v2.900h2.900M14 15.300v-2.900h-2.900', safe: 'M3.500 3.500h11v10h-11zM9 6.300a2.200 2.200 0 1 0 0 4.400 2.200 2.200 0 0 0 0-4.400ZM5 13.500v1.500M13 13.500v1.500', keys: 'M2.500 5h13v8.500h-13zM5 7.700h.01M7.700 7.700h.01M10.400 7.700h.01M13 7.700h.01M6 10.700h6', info: 'M9 8.200v4.600M9 5.200v.9M2.400 9a6.600 6.600 0 1 0 13.200 0 6.600 6.600 0 1 0-13.200 0', quit: 'M9 2.700v6M12.700 5.200a5.500 5.500 0 1 1-7.400 0', check: 'm3.500 9.500 3.500 3.500 7.500-8',
} as const;
export type Sign = keyof typeof SIGNS;
/** What kind of thing it does, in a colour */
const TINT: Record<string, string> = { page: '#2f7fd6', look: '#a855c9', move: '#0f9a8a', calm: '#5b67d8', dev: '#c2601a', gone: '#cc3d3d' };
const KIND: Partial<Record<Sign, keyof typeof TINT>> = { back: 'page', reload: 'page', split: 'page', link: 'page', out: 'page', home: 'page', sun: 'look', palette: 'look', layout: 'look', bar: 'look', left: 'look', right: 'look', top: 'look', bottom: 'look', names: 'look', larger: 'look', smaller: 'look', moon: 'calm', quiet: 'calm', bell: 'calm', focus: 'calm', code: 'dev', clear: 'gone', quit: 'gone' };
export const Mark = ({ of, color, size = 30 }: { of: Sign; color?: string | undefined; size?: number }) => (
  <span class="mark" aria-hidden="true" style={{ width: `${size}px`, height: `${size}px`, '--tint': color ?? TINT[KIND[of] ?? 'move'] }}>
    <svg width={size * 0.6} height={size * 0.6} viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"><path d={SIGNS[of]} /></svg>
  </span>
);
