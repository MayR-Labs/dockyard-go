// Runs in the page that is looked at, as text, so nothing from outside of it can be used here. It only reads

export interface Seen {
  html: string; url: string; first: number; paint: number; big: { ms: number; what: string; url: string } | null; shift: number; busy: number; ready: number; done: number; wide: number; view: number;
  small: number; taps: string[]; pictures: { url: string; natural: [number, number]; shown: [number, number]; top: boolean; broken: boolean }[]; fonts: number;
}
export async function measureWork(): Promise<Seen> {
  const read = (type: string) => new Promise<PerformanceEntry[]>((done) => {
    const all: PerformanceEntry[] = [];
    try { new PerformanceObserver((l) => all.push(...l.getEntries())).observe({ type, buffered: true, ...(type === 'event' ? { durationThreshold: 16 } : {}) } as PerformanceObserverInit); } catch { /* it doesn't know this one */ }
    setTimeout(() => done(all), 250);
  });
  const [big, shifts, long] = await Promise.all(['largest-contentful-paint', 'layout-shift', 'longtask'].map(read)) as [any[], any[], any[]];
  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  const last = big.at(-1);
  // The worst five seconds of moving things, as Chrome counts it
  let [worst, sum, from, before] = [0, 0, 0, 0];
  for (const s of shifts) { if (s.hadRecentInput) continue; if (s.startTime - before > 1000 || s.startTime - from > 5000) { sum = 0; from = s.startTime; } before = s.startTime; sum += s.value; worst = Math.max(worst, sum); }
  const view = innerHeight;
  let [chars, tiny] = [0, 0];
  const walk = document.createTreeWalker(document.body ?? document.documentElement, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(), i = 0; n && i < 20000; n = walk.nextNode(), i++) {
    const t = n.nodeValue!.trim().length;
    const p = n.parentElement;
    if (!t || !p || !p.checkVisibility()) continue;
    chars += t;
    if (parseFloat(getComputedStyle(p).fontSize) < 12) tiny += t;
  }
  const taps: string[] = [];
  for (const e of [...document.querySelectorAll('a[href], button, input:not([type=hidden]), select, [role=button]')].slice(0, 3000)) {
    const r = e.getBoundingClientRect();
    if (!r.width || !r.height || !e.checkVisibility() || (r.width >= 24 && r.height >= 24)) continue;
    // A link in a line of text is as high as the line, and that is fine
    if (getComputedStyle(e).display === 'inline' && [...(e.parentElement?.childNodes ?? [])].some((x) => x.nodeType === 3 && x.nodeValue!.trim())) continue;
    taps.push(`${(e.textContent || e.getAttribute('aria-label') || e.tagName.toLowerCase()).trim().replace(/\s+/g, ' ').slice(0, 60)} (${Math.round(r.width)} × ${Math.round(r.height)})`);
  }
  return {
    html: document.documentElement.outerHTML.slice(0, 8_000_000), url: location.href, first: nav ? nav.responseStart - nav.startTime : 0, paint: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0,
    big: last ? { ms: last.startTime, what: last.element ? `<${last.element.tagName.toLowerCase()}> ${(last.element.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 80)}` : '', url: last.url ?? '' } : null,
    shift: worst, busy: long.reduce((n, x) => n + Math.max(0, x.duration - 50), 0), ready: nav?.domContentLoadedEventEnd ?? 0, done: nav?.loadEventEnd ?? 0, wide: document.documentElement.scrollWidth, view: innerWidth, small: chars ? tiny / chars : 0, taps,
    pictures: [...document.images].slice(0, 1000).filter((i) => i.checkVisibility()).map((i) => { const r = i.getBoundingClientRect(); return { url: i.currentSrc || i.src, natural: [i.naturalWidth, i.naturalHeight], shown: [Math.round(r.width), Math.round(r.height)], top: r.top < view && r.width > 0, broken: i.complete && !i.naturalWidth && Boolean(i.currentSrc) && !/\.svg/.test(i.currentSrc) }; }),
    fonts: document.fonts.size,
  };
}
