// Makes the parts that talk to macOS, for both kinds of Mac: where it is, and when fingers leave the trackpad. It needs
// a Mac with the tools of Xcode, so what it makes is committed, and build.mjs only copies it. They are built on the
// part of Node that stays the same with each version. `node native.mjs fingers` makes only that one.
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const PARTS = { where: ['Foundation', 'CoreLocation'], fingers: ['Cocoa'] };
const headers = path.join(path.dirname(path.dirname(process.execPath)), 'include', 'node');
const wanted = process.argv.slice(2);
for (const [name, frameworks] of Object.entries(PARTS)) {
  if (wanted.length && !wanted.includes(name)) continue;
  const out = `src/native/${name}.node`;
  execFileSync('/usr/bin/clang', ['-arch', 'x86_64', '-arch', 'arm64', '-mmacosx-version-min=13.0', '-fobjc-arc', '-Os', '-Wall', '-Werror', '-DNAPI_VERSION=8', '-I', headers, '-bundle', '-undefined', 'dynamic_lookup', ...frameworks.flatMap((f) => ['-framework', f]), '-Wl,-x', '-o', out, `src/native/${name}.m`], { stdio: 'inherit' });
  execFileSync('/usr/bin/codesign', ['--force', '--sign', '-', '--identifier', `ng.mlabs.dockyard.${name}`, out], { stdio: 'inherit' });
}
