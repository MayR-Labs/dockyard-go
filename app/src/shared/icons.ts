import data from './catalogue.json' with { type: 'json' };

const plain = (url: string) => URL.parse(url)?.href ?? url;
const site = (url: string) => `site ${URL.parse(url)?.hostname.replace(/^www\./, '')}`;
// Sheets, Slides and Forms live here too, so their pages keep the icon they give themselves
const MANY = 'site docs.google.com';
const icons = new Map<string, string>();
for (const a of data.apps as { name: string; url: string; icon?: string }[]) {
  if (!a.icon) continue;
  icons.set(`${a.name} ${plain(a.url)}`, a.icon);
  icons.set(plain(a.url), a.icon);
  if (URL.parse(a.url)?.pathname === '/' && site(a.url) !== MANY) icons.set(site(a.url), a.icon);
}

/**
 * The icon that comes with Dockyard for this app. The name decides between two apps at one
 * address. A page deeper in a site has the icon of the site, if the catalogue has the site
 * itself: github.com/you is GitHub, but docs.google.com is more than one app.
 */
export const iconOf = (name: string, url: string): string | undefined => icons.get(`${name} ${plain(url)}`) ?? icons.get(plain(url)) ?? icons.get(site(url));
