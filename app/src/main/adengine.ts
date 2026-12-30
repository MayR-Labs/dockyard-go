// The rules of what is an ad. It is read only by those who block them. As a worker it makes the rules ready, which takes a moment
import { parentPort, workerData } from 'node:worker_threads';
import { FiltersEngine, Request } from '@ghostery/adblocker';

const config = { enableHtmlFiltering: false, loadCSPFilters: false, loadExtendedSelectors: false, enableMutationObserver: false };
if (parentPort && Array.isArray(workerData?.lists)) {
  const bytes = FiltersEngine.parse(workerData.lists.join('\n'), config).serialize();
  parentPort.postMessage(bytes);
}

export interface Engine {
  /** Whether what a page asks for is an ad */
  stops(url: string, from: string, type: string): boolean;
  /** What to hide on a page, as styles. `parts` is what is in it */
  hides(url: string, parts: { classes: string[]; ids: string[]; hrefs: string[] } | null): string;
}
export function open(bytes: Uint8Array): Engine {
  const e = FiltersEngine.deserialize(bytes);
  return {
    stops: (url, from, type) => e.match(Request.fromRawDetails({ url, sourceUrl: from, type: type as 'script' })).match,
    hides(url, parts) {
      const host = URL.parse(url)?.hostname ?? '';
      const { domain } = Request.fromRawDetails({ url, type: 'mainFrame' });
      return e.getCosmeticsFilters({ url, hostname: host, domain, ...(parts ?? {}), getBaseRules: !parts, getRulesFromHostname: !parts, getRulesFromDOM: Boolean(parts), getInjectionRules: false, getExtendedRules: false }).styles;
    },
  };
}
