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
  assert.ok(!html.includes('<!--SCRIPTS-->'), 'template marker leaked into JavaScript');
  const scripts = Array.from(html.matchAll(/<script>\n([\s\S]*?)\n<\/script>/g), m => m[1]);
  assert.equal(scripts.length, 10);
  const three = fs.readFileSync(path.join(root, 'node_modules/three/build/three.min.js'), 'utf8');
  assert.ok(scripts[0] === three, 'embedded runtime must preserve replacement tokens like $&');
  for (const script of scripts) new (require('node:vm').Script)(script);
  assert.match(html, /PW\.makeGame/);
  assert.match(html, /PW\.app/);
});

test('all modules required by the build are present', () => {
  const modules = ['core', 'world', 'vehicles', 'police', 'dialogue', 'game', 'audio', 'render', 'ui'];
  for (const name of modules) {
    assert.ok(fs.existsSync(path.join(root, 'src', name + '.js')), 'missing src/' + name + '.js');
  }
});

test('dev server rebuilds the game without exposing project files', { timeout: 15000 }, async t => {
  const { spawn } = require('node:child_process');
  const { once } = require('node:events');
  const server = spawn(process.execPath, ['dev.js'], {
    cwd: root, env: { ...process.env, PORT: '0' }
  });
  t.after(() => server.kill());
  const [line] = await once(server.stdout, 'data');
  const url = line.toString().match(/http:\/\/127\.0\.0\.1:\d+/)[0];
  const response = await fetch(url);
  assert.equal(response.status, 200);
  assert.ok(await response.text() === fs.readFileSync(distFile, 'utf8'));
  assert.equal((await fetch(url + '/package.json')).status, 404);
});
