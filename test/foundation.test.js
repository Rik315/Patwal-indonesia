'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const distFile = path.join(root, 'dist', 'index.html');

test('production build completes and emits a self-contained HTML file', () => {
  const result = spawnSync(process.execPath, ['build.js'], {
    cwd: root,
    encoding: 'utf8'
  });

  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.match(result.stdout, /Build successful: dist\/index\.html/);
  assert.ok(fs.existsSync(distFile), 'dist/index.html should exist');

  const html = fs.readFileSync(distFile, 'utf8');
  assert.ok(html.length > 100_000, 'bundled HTML should contain the Three.js runtime and game modules');
  assert.ok(html.includes('<canvas id="view">'), 'game canvas should be present in output');
  assert.match(html, /THREE/);
  assert.match(html, /PW\.makeGame/);
  assert.match(html, /PW\.app/);
});

test('all modules required by the build are present', () => {
  const modules = ['core', 'world', 'vehicles', 'police', 'dialogue', 'game', 'audio', 'render', 'ui'];
  for (const name of modules) {
    assert.ok(fs.existsSync(path.join(root, 'src', name + '.js')), 'missing src/' + name + '.js');
  }
});
