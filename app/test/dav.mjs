// A small server for contacts, or with `events` for a calendar, as Google or Nextcloud have one. It keeps what it is given, and can behave oddly
import http from 'node:http';

export async function davServer({ user = 'ada', secret = 'pass', /** Gives new ones a name of its own, as Google does */ renames = false, /** What it leaves out */ drops = /^CATEGORIES/im, events = false } = {}) {
  const cards = new Map();
  let n = 0;
  const asked = [];
  const s = { cards, asked, user, secret, renames, busy: false };
  const put = (name, text) => cards.set(name, { text: text.split('\r\n').filter((l) => !drops?.test(l)).join('\r\n'), etag: `"${++n}"` });
  s.put = put;
  const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const book = events ? '/dav/ada/work/' : '/dav/ada/contacts/';
  const well = events ? '/.well-known/caldav' : '/.well-known/carddav';
  const [ns, home, data] = events ? ['caldav', 'calendar-home-set', 'calendar-data'] : ['carddav', 'addressbook-home-set', 'address-data'];
  const cal = (href, name, comp, more = '') => one(href, `<D:resourcetype><D:collection/><C:calendar/></D:resourcetype><D:displayname>${name}</D:displayname><C:supported-calendar-component-set><C:comp name="${comp}"/></C:supported-calendar-component-set>${more}`);
  const multi = (a, all) => a.writeHead(207, { 'content-type': 'application/xml' }).end(`<?xml version="1.0"?><D:multistatus xmlns:D="DAV:" xmlns:C="urn:ietf:params:xml:ns:${ns}">${all.join('')}</D:multistatus>`);
  const one = (href, prop) => `<D:response><D:href>${href}</D:href><D:propstat><D:prop>${prop}</D:prop><D:status>HTTP/1.1 200 OK</D:status></D:propstat><D:propstat><D:prop><D:quota/></D:prop><D:status>HTTP/1.1 404 Not Found</D:status></D:propstat></D:response>`;
  const server = http.createServer((q, a) => {
    let body = '';
    q.setEncoding('utf8').on('data', (x) => { body += x; }).on('end', () => {
      asked.push(`${q.method} ${q.url}`);
      if (q.headers.authorization !== `Basic ${Buffer.from(`${s.user}:${s.secret}`).toString('base64')}`) return a.writeHead(401).end();
      if (s.busy) return a.writeHead(503).end();
      const name = decodeURIComponent(q.url.replace(book, ''));
      if (q.url === well) return a.writeHead(301, { location: '/dav/' }).end();
      if (q.url === '/') return a.writeHead(405).end();
      if (q.url === '/dav/') return multi(a, [one('/dav/', '<D:current-user-principal><D:href>/dav/me/</D:href></D:current-user-principal>')]);
      if (q.url === '/dav/me/') return multi(a, [one('/dav/me/', `<C:${home}><D:href>/dav/ada/</D:href></C:${home}>`)]);
      if (events && q.url === '/dav/ada/') return multi(a, [one('/dav/ada/', '<D:resourcetype><D:collection/></D:resourcetype>'), cal(book, 'Work', 'VEVENT', '<A:calendar-color xmlns:A="http://apple.com/ns/ical/">#CC3D5AFF</A:calendar-color>'), cal('/dav/ada/todo/', 'To do', 'VTODO'), cal('/dav/ada/team/', 'Holidays', 'VEVENT', '<D:current-user-privilege-set><D:privilege><D:read/></D:privilege></D:current-user-privilege-set>')]);
      if (events && q.url === '/dav/ada/team/') return multi(a, [one('/dav/ada/team/', '<D:resourcetype><D:collection/></D:resourcetype>')]);
      if (q.url === '/dav/ada/') return multi(a, [one('/dav/ada/', '<D:resourcetype><D:collection/></D:resourcetype>'), one(book, '<D:resourcetype><D:collection/><C:addressbook/></D:resourcetype><D:displayname>My &amp; people</D:displayname>'), one('/dav/ada/all/', '<D:resourcetype><D:collection/><C:addressbook/></D:resourcetype><D:current-user-privilege-set><D:privilege><D:read/></D:privilege></D:current-user-privilege-set>')]);
      if (q.url === book && q.method === 'PROPFIND') return multi(a, [one(book, '<D:resourcetype><D:collection/></D:resourcetype>'), ...[...cards].map(([k, c]) => one(book + encodeURIComponent(k), `<D:getetag>${esc(c.etag)}</D:getetag>`))]);
      if (q.url === book && q.method === 'REPORT') return multi(a, [...body.matchAll(/<d:href>([^<]+)</g)].map((m) => decodeURIComponent(m[1].replace(book, ''))).filter((k) => cards.has(k)).map((k) => one(book + encodeURIComponent(k), `<D:getetag>${esc(cards.get(k).etag)}</D:getetag><C:${data}>${esc(cards.get(k).text)}</C:${data}>`)));
      const had = cards.get(name);
      if (q.method === 'PUT') {
        if (q.headers['if-none-match'] === '*' ? had : had?.etag !== q.headers['if-match']) return a.writeHead(412).end();
        const to = s.renames && !had ? `g${++n}` : name;
        put(to, s.renames && !had ? body.replace(/^UID:.*$/m, `UID:${to}`) : body);
        return a.writeHead(201).end();
      }
      if (q.method === 'DELETE') { if (!had) return a.writeHead(404).end(); if (q.headers['if-match'] && q.headers['if-match'] !== had.etag) return a.writeHead(412).end(); cards.delete(name); return a.writeHead(204).end(); }
      a.writeHead(404).end();
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  s.url = `http://127.0.0.1:${server.address().port}`;
  s.close = () => { server.closeAllConnections(); server.close(); };
  return s;
}
