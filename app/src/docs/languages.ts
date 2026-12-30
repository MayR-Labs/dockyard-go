// The languages of code that are coloured in the editors. Each is loaded when a document has it
import { LanguageDescription, LanguageSupport, type StreamParser, StreamLanguage } from '@codemirror/language';

const old = (p: Promise<StreamParser<unknown>>) => p.then((x) => new LanguageSupport(StreamLanguage.define(x)));
const one = (name: string, alias: string[], load: () => Promise<LanguageSupport>) => LanguageDescription.of({ name, alias, load });
export const languages = [
  one('JavaScript', ['js', 'node', 'mjs'], () => import('@codemirror/lang-javascript').then((m) => m.javascript())),
  one('JSX', [], () => import('@codemirror/lang-javascript').then((m) => m.javascript({ jsx: true }))),
  one('TypeScript', ['ts'], () => import('@codemirror/lang-javascript').then((m) => m.javascript({ typescript: true }))),
  one('TSX', [], () => import('@codemirror/lang-javascript').then((m) => m.javascript({ jsx: true, typescript: true }))),
  one('HTML', ['xhtml'], () => import('@codemirror/lang-html').then((m) => m.html())),
  one('CSS', [], () => import('@codemirror/lang-css').then((m) => m.css())),
  one('JSON', ['json5'], () => import('@codemirror/lang-json').then((m) => m.json())),
  one('Python', ['py'], () => import('@codemirror/lang-python').then((m) => m.python())),
  one('PHP', [], () => import('@codemirror/lang-php').then((m) => m.php())),
  one('SQL', ['mysql', 'postgres', 'postgresql', 'sqlite'], () => import('@codemirror/lang-sql').then((m) => m.sql())),
  one('Go', ['golang'], () => import('@codemirror/lang-go').then((m) => m.go())),
  one('Rust', ['rs'], () => import('@codemirror/lang-rust').then((m) => m.rust())),
  one('Java', [], () => import('@codemirror/lang-java').then((m) => m.java())),
  one('C++', ['c', 'cpp', 'h'], () => import('@codemirror/lang-cpp').then((m) => m.cpp())),
  one('C#', ['csharp', 'cs'], () => old(import('@codemirror/legacy-modes/mode/clike').then((m) => m.csharp))),
  one('Kotlin', ['kt'], () => old(import('@codemirror/legacy-modes/mode/clike').then((m) => m.kotlin))),
  one('Dart', [], () => old(import('@codemirror/legacy-modes/mode/clike').then((m) => m.dart))),
  one('Swift', [], () => old(import('@codemirror/legacy-modes/mode/swift').then((m) => m.swift))),
  one('Ruby', ['rb'], () => old(import('@codemirror/legacy-modes/mode/ruby').then((m) => m.ruby))),
  one('Shell', ['bash', 'sh', 'zsh'], () => old(import('@codemirror/legacy-modes/mode/shell').then((m) => m.shell))),
  one('Dockerfile', ['docker'], () => old(import('@codemirror/legacy-modes/mode/dockerfile').then((m) => m.dockerFile))),
  one('YAML', ['yml'], () => import('@codemirror/lang-yaml').then((m) => m.yaml())),
  one('TOML', ['ini'], () => old(import('@codemirror/legacy-modes/mode/toml').then((m) => m.toml))),
  one('XML', ['svg', 'rss'], () => import('@codemirror/lang-xml').then((m) => m.xml())),
  one('Diff', ['patch'], () => old(import('@codemirror/legacy-modes/mode/diff').then((m) => m.diff))),
  one('LaTeX', ['tex', 'latex', 'math'], () => old(import('@codemirror/legacy-modes/mode/stex').then((m) => m.stex))),
];
