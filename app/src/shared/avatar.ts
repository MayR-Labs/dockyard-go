// Small faces for profiles and identities. A number is always the same face, so nothing is fetched or kept but the picture

const PAIRS = [['#12557a', '#ffd9a8'], ['#1c6b4a', '#ffe08a'], ['#6b3a78', '#ffc7d6'], ['#9c3b2e', '#ffe3c2'], ['#26323a', '#a9def9'], ['#b45309', '#fff3b0'], ['#0f6670', '#ffc9a3'], ['#a03060', '#d9ccff'], ['#4338ca', '#c5f2d8'], ['#475569', '#ffd1b8']] as const;
const HEADS = ['<circle cx="50" cy="56" r="30"/>', '<rect x="21" y="27" width="58" height="58" rx="18"/>', '<path d="M50 24c20 0 31 14 31 33 0 17-13 29-31 29S19 74 19 57c0-19 11-33 31-33Z"/>', '<path d="M50 22 82 46 70 85H30L18 46Z" stroke-width="10" stroke-linejoin="round"/>'];
const TOPS = ['', '<path d="M27 38 24 12 46 28ZM73 38 76 12 54 28Z" stroke-width="5" stroke-linejoin="round"/>', '<circle cx="25" cy="32" r="12"/><circle cx="75" cy="32" r="12"/>', '<path d="M50 30V12" stroke-width="5" stroke-linecap="round"/><circle cx="50" cy="11" r="6"/>', '<path d="M35 32c-3-19-15-19-13-5M65 32c3-19 15-19 13-5" fill="none" stroke-width="7" stroke-linecap="round"/>', '<path d="M34 30q4-15 12-7 4-13 10-1 9-8 11 8Z" stroke-width="4" stroke-linejoin="round"/>'];
const EYES = ['<circle cx="39" cy="53" r="4.5"/><circle cx="61" cy="53" r="4.5"/>', '<path d="M33 54q6-8 12 0M55 54q6-8 12 0" fill="none"/>', '<path d="M33 52q6 7 12 0M55 52q6 7 12 0" fill="none"/>', '<circle cx="39" cy="53" r="8.5" fill="none"/><circle cx="61" cy="53" r="8.5" fill="none"/><path d="M47.5 53h5"/><circle cx="39" cy="53" r="2"/><circle cx="61" cy="53" r="2"/>', '<circle cx="39" cy="53" r="4.5"/><path d="M55 54q6-6 12 0" fill="none"/>', '<circle cx="50" cy="51" r="9" fill="#fff"/><circle cx="50" cy="51" r="3.5"/>'];
const MOUTHS = ['<path d="M41 67q9 9 18 0"/>', '<path d="M42 69h16"/>', '<path d="M40 66h20q-2 11-10 11t-10-11Z"/>', '<circle cx="50" cy="70" r="4"/>', '<path d="M43 70q8 3 14-4"/>'];

/** How many there are before the first one comes again */
export const FACES = PAIRS.length * HEADS.length * TOPS.length * EYES.length * MOUTHS.length;

export function avatar(n: number): string {
  let left = Math.abs(Math.trunc(n)) % FACES;
  const next = <T>(all: readonly T[]): T => { const x = all[left % all.length]!; left = Math.floor(left / all.length); return x; };
  // The colour changes first, so that neighbours look different
  const [back, skin] = next(PAIRS);
  const [head, eyes, top, mouth] = [next(HEADS), next(EYES), next(TOPS), next(MOUTHS)];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="128" height="128"><rect width="100" height="100" fill="${back}"/><g fill="${skin}" stroke="${skin}" stroke-width="0">${top}${head}</g><g fill="#1a1d1f" stroke="#1a1d1f" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">${eyes}<g fill="${mouth.includes('Z') ? '#1a1d1f' : 'none'}">${mouth}</g></g></svg>`;
}
/** Some that are far apart, beginning anywhere */
export const faces = (from: number, n: number): number[] => Array.from({ length: n }, (_, i) => (from + i * 1237) % FACES);
