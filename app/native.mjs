// Makes the part that asks macOS where it is, for both kinds of Mac. It needs a Mac with the tools of Xcode, so what
// it makes is committed, and build.mjs only copies it. It is built on the part of Node that stays the same with each version.
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const headers = path.join(path.dirname(path.dirname(process.execPath)), 'include', 'node');
const out = 'src/native/where.node';
execFileSync('/usr/bin/clang', ['-arch', 'x86_64', '-arch', 'arm64', '-mmacosx-version-min=13.0', '-fobjc-arc', '-Os', '-Wall', '-Werror', '-DNAPI_VERSION=8', '-I', headers, '-bundle', '-undefined', 'dynamic_lookup', '-framework', 'Foundation', '-framework', 'CoreLocation', '-Wl,-x', '-o', out, 'src/native/where.m'], { stdio: 'inherit' });
execFileSync('/usr/bin/codesign', ['--force', '--sign', '-', '--identifier', 'ng.mlabs.dockyard.where', out], { stdio: 'inherit' });
