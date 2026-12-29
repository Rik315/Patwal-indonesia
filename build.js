'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ROOT = __dirname;
const DIST = path.join(ROOT, 'dist');
const OUTPUT = path.join(DIST, 'index.html');
const TEMP_OUTPUT = path.join(DIST, '.index.html.tmp');
const ENTRY = path.join(ROOT, 'src', 'index.html');
const THREE_BUNDLE = path.join(ROOT, 'node_modules', 'three', 'build', 'three.min.js');
const MODULES = [
  'core',
  'world',
  'vehicles',
  'police',
  'dialogue',
  'game',
  'audio',
  'render',
  'ui'
];

function readRequired(file) {
  if (!fs.existsSync(file)) {
    throw new Error('Required build input not found: ' + path.relative(ROOT, file));
  }
  return fs.readFileSync(file, 'utf8');
}

function inlineScript(source, label) {
  if (!source.trim()) throw new Error('Build input is empty: ' + label);
  // Prevent an embedded closing tag from terminating the generated script element.
  return '<script>\n' + source.replace(/<\\/script/gi, '<\\\\/script') + '\n</script>';
}

function build() {
  const html = readRequired(ENTRY);
  const marker = '<!--SCRIPTS-->';
  const occurrences = html.split(marker).length - 1;
  if (occurrences !== 1) {
    throw new Error('src/index.html must contain exactly one ' + marker + ' marker; found ' + occurrences);
  }

  const scripts = [
    inlineScript(readRequired(THREE_BUNDLE), 'Three.js bundle'),
    ...MODULES.map(name => inlineScript(
      readRequired(path.join(ROOT, 'src', name + '.js')),
      'src/' + name + '.js'
    ))
  ].join('\n');

  const output = html.replace(marker, scripts);
  if (output.includes(marker)) throw new Error('Build marker was not fully replaced');

  fs.mkdirSync(DIST, { recursive: true });
  fs.writeFileSync(TEMP_OUTPUT, output, 'utf8');
  fs.renameSync(TEMP_OUTPUT, OUTPUT);

  const bytes = fs.statSync(OUTPUT).size;
  console.log('Build successful: dist/index.html (' + bytes + ' bytes)');
  return OUTPUT;
}

try {
  build();
} catch (error) {
  console.error('Build failed:', error.message);
  process.exitCode = 1;
}
