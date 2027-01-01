// A whole update, from the button in the app to the new one: node test/update.mjs go
// It makes two versions of the command, and an app with the first one. On a Mac and on Linux all of it is in a folder
// of its own. Windows knows only one place for apps, so there it runs only on the computers of GitHub.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { attach, begin, click, failures, home, isUi, Line, saved, site, state, step, text, ui, until, use, usual, wait } from './drive.mjs';

const { platform, arch, env } = process;
const win = platform === 'win32';
if (win && !env.CI) throw new Error('Not on a computer of somebody: it would replace their Dockyard');
const own = path.join(home, 'person');
const tools = path.join(home, 'tools');
for (const d of [own, tools]) fs.mkdirSync(d);
const there = { ...env, DOCKYARD_HOME: home, ...(win ? {} : { HOME: own, XDG_DATA_HOME: '', XDG_CACHE_HOME: '', XDG_CONFIG_HOME: '' }) };
const exe = win ? '.exe' : '';
const name = `dockyard-${{ darwin: 'darwin', win32: 'windows', linux: 'linux' }[platform]}-${{ x64: 'amd64', arm64: 'arm64' }[arch]}${exe}`;
const program = (v) => path.join(tools, `${v}${exe}`);
for (const v of ['v0.90.0', 'v0.91.0']) execFileSync('go', ['build', '-ldflags', `-X github.com/MayR-Labs/dockyard-go/cmd.Version=${v}`, '-o', program(v), './cmd/dockyard'], { cwd: path.join(import.meta.dirname, '..', '..'), stdio: 'inherit' });
// The engine that is on this computer already needn't be loaded again
if (platform === 'darwin') {
  const [from, to] = [env.HOME, own].map((h) => path.join(h, 'Library', 'Caches', 'dockyard'));
  if (fs.existsSync(from)) fs.cpSync(from, to, { recursive: true, mode: fs.constants.COPYFILE_FICLONE });
}
const old = (...a) => execFileSync(program('v0.90.0'), a, { env: there, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();
old('--no-open');
const app = old('where');
if (!win) assert.ok(app.startsWith(home), app);
const place = platform === 'darwin' ? path.resolve(app, '../../..') : path.dirname(app);
const made = () => JSON.parse(fs.readFileSync(path.join(place, platform === 'darwin' ? 'Contents/Resources' : 'resources', 'app', 'package.json'), 'utf8')).made;
const next = path.join(path.dirname(place), '.dockyard-next');
assert.equal(made(), 'v0.90.0');

let wrong = true;
const good = fs.readFileSync(program('v0.91.0'));
const github = http.createServer((q, r) => {
  if (q.url === '/checksums.txt') return r.end(`${createHash('sha256').update(good).digest('hex')}  ${name}\n`);
  if (q.url === `/${name}`) return r.writeHead(200, { 'content-length': good.length }).end(wrong ? Buffer.alloc(good.length) : good);
  r.end('{"tag_name":"v0.91.0"}');
}).listen(0, '127.0.0.1');
await once(github, 'listening');
const news = `http://127.0.0.1:${github.address().port}/`;

const line = path.join(home, 'DevToolsActivePort');
/** The number of the first process of Dockyard, or 0 */
const running = () => {
  try {
    if (win) return Number(execFileSync('powershell', ['-NoProfile', '-Command', `(Get-CimInstance Win32_Process -Filter "Name='Dockyard.exe'" | Where-Object { $_.CommandLine -notmatch '--type=' } | Select-Object -First 1).ProcessId`], { encoding: 'utf8' }).trim()) || 0;
    const pid = Number(fs.readlinkSync(path.join(home, 'SingletonLock')).split('-').at(-1));
    process.kill(pid, 0);
    return pid;
  } catch { return 0; }
};
const stop = () => { if (win) try { execFileSync('taskkill', ['/F', '/IM', 'Dockyard.exe']); } catch { /* it is closed */ } else if (running()) process.kill(running(), 'SIGKILL'); };
process.on('exit', stop);
/** The way a person opens it. On a Mac that decides what the app may do to other apps, and to itself */
const launch = async () => {
  fs.rmSync(line, { force: true });
  const more = ['--remote-debugging-port=0', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'];
  if (platform === 'darwin') execFileSync('/usr/bin/open', ['-n', ...['DOCKYARD_HOME', 'HOME'].flatMap((k) => ['--env', `${k}=${there[k]}`]), '--env', `DOCKYARD_TEST_NEWS=${news}`, place, '--args', ...more]);
  else spawn(app, more, { env: { ...there, DOCKYARD_TEST_NEWS: news }, detached: true, stdio: 'ignore' }).unref();
  attach(await until(async () => Number(fs.readFileSync(line, 'utf8').split('\n')[0]), 'the way inside', 30_000));
  use(await Line.to(isUi));
  await ui.ready();
};
const quit = async () => { void ui.run(`dockyard.act('quit', 'now')`).catch(() => {}); await until(async () => !running(), 'an end', 15_000); };

const one = await site('One');
begin(usual(one, one));
await launch();
await step('it finds the new version, and throws away a file that isn’t the released one', async () => {
  await until(() => ui.run(`Boolean(document.querySelector('[aria-label=More] .dot'))`), 'the dot');
  await click('More');
  await click('Dockyard 0.91.0 is out');
  await ui.shot('update-out');
  await click('Update now');
  await until(async () => (await text()).includes('isn’t the file that was released'), 'the refusal', 30_000);
  await ui.shot('update-refused');
  assert.ok(!fs.existsSync(next) && !fs.readdirSync(path.join(home, 'Update')).length, 'nothing of it stays');
  assert.equal(made(), 'v0.90.0');
});
await step('it makes the new one ready while Dockyard stays open', async () => {
  wrong = false;
  await click('Try again');
  await until(async () => /Putting it together|Getting it/.test(await text()), 'the work');
  await ui.shot('update-busy');
  await until(async () => (await text()).includes('0.91.0 is ready'), 'the new one', 90_000);
  await ui.shot('update-ready');
  assert.equal(made(), 'v0.90.0', 'nothing changed yet');
  assert.ok(running());
});
await step('one that is ready waits, also when Dockyard was closed in between', async () => {
  await quit();
  assert.equal(made(), 'v0.90.0');
  await launch();
  await click('More');
  await click('Dockyard 0.91.0 is ready');
});
await step('if it can’t be put in place, the old one opens again', async () => {
  const before = running();
  fs.renameSync(next, `${next}-away`);
  await click('Restart now');
  await until(async () => fs.existsSync(path.join(home, 'Update', 'result.json')) || (running() && running() !== before), 'an answer', 30_000);
  await until(async () => running() && !fs.existsSync(path.join(home, 'Update', 'result.json')), 'the old one to be open, and to know', 30_000);
  assert.equal(made(), 'v0.90.0');
  assert.ok(!fs.existsSync(path.join(home, 'Update', 'ready.json')));
  fs.renameSync(`${next}-away`, next);
  stop();
  await until(async () => !running(), 'an end');
  await launch();
  await click('More');
  await click('Dockyard 0.91.0 is out');
  await click('Update now');
  await until(async () => (await text()).includes('0.91.0 is ready'), 'the new one again', 60_000);
});
await step('it closes, and opens again as the new one, with everything as it was', async () => {
  const before = running();
  const { profiles } = state();
  const t = Date.now();
  await click('Restart now');
  await until(async () => made() === 'v0.91.0', 'the new one in its place', 60_000);
  await until(async () => running() && running() !== before && !fs.existsSync(next), 'it to be open', 30_000);
  console.log(`      closed and open again after ${Date.now() - t} ms`);
  await until(async () => !fs.existsSync(path.join(home, 'Update', 'result.json')), 'the new one to have read how it went', 15_000);
  await saved((s) => JSON.stringify(s.profiles.map((p) => p.workspaces.map((w) => w.apps.map((a) => a.id)))) === JSON.stringify(profiles.map((p) => p.workspaces.map((w) => w.apps.map((a) => a.id)))), 'the apps');
  await wait(1500);
  assert.ok(running(), 'it goes on');
  if (platform === 'darwin') execFileSync('/usr/bin/codesign', ['--verify', '--deep', '--strict', place]);
});
await step('the older command opens it, and doesn’t bring the old one back', async () => {
  stop();
  await until(async () => !running(), 'an end');
  old('--no-open');
  assert.equal(made(), 'v0.91.0');
  assert.match(old('doctor'), /updated itself/);
});
if (platform === 'darwin') try { execFileSync('/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister', ['-u', place]); } catch { /* it wasn't known */ }
console.log(failures() ? `${failures()} failed` : 'All good');
process.exit(failures() ? 1 : 0);
