// A day at Dockyard: made-up people, shops and sums
import fs from 'node:fs';
import path from 'node:path';
import * as H from '../../../app/src/shared/home.ts';
import { PHOTOS } from '../../../app/src/shared/photos.ts';
const art = (n) => { try { return 'data:image/png;base64,' + fs.readFileSync(new URL(`${n}.png`, import.meta.url)).toString('base64'); } catch { return null; } };
const now = new Date(), day = (n) => { const d = new Date(now.getTime() + n * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const main = 'readprofile01'; let n = 0;
const app = (name, url, login = main, label = '') => ({ id: `appapp${String(++n).padStart(2, '0')}`, name, label, url, color: '#335577', login, sleep: 15 });
export function seed({ mode = 'dark', photo = 'trails', w = 860, h = 1080, apps, open = null, more = {}, home = {}, names = true, list = 'left', color = 'harbour', jots = [] } = {}) {
  const space = 'spaceone1'; let skip = 0;
  for (; skip < 40; skip++) if (JSON.stringify(PHOTOS[H.ofDay(space, day(0), PHOTOS.length, skip)]).includes(photo)) break;
  const talk = apps?.(app) ?? [app('Gmail', 'https://mail.google.com/'), app('Gmail', 'https://mail.google.com/', 'identbake1', 'Bakery'), app('Gmail', 'https://mail.google.com/', 'identhome1', 'Home'), app('WhatsApp', 'https://web.whatsapp.com/'), app('WhatsApp', 'https://web.whatsapp.com/', 'identbake1', 'Bakery'), app('Google Calendar', 'https://calendar.google.com/'), app('Slack', 'https://app.slack.com/'), app('Notion', 'https://www.notion.so/'), app('Figma', 'https://www.figma.com/'), app('GitHub', 'https://github.com/')];
  return { version: 1, me: { name: 'Ada', asked: true }, ...more, profiles: [{ id: 'profile01', name: 'Studio', open: space, identities: [{ id: 'identbake1', name: 'Bakery', color: '#1c6b4a', art: art('bakery') }, { id: 'identhome1', name: 'Home', color: '#6b3a78', art: art('home') }], look: { color, mode, names, list }, bounds: { x: 60, y: 40, width: w, height: h }, workspaces: [{ id: space, name: 'Today', open, apps: talk, jots, home: { ...H.newHome(), skip, aim: { text: 'Finish the launch film', day: day(0), done: false }, show: { ...H.newHome().show, weather: false, progress: false }, ...home } }, { id: 'spacetwo2', name: 'Build', apps: [] }, { id: 'spacethr3', name: 'Write', apps: [] }] }] };
}
export { day };
