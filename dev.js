'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const port = Number(process.env.PORT || 4173);
http.createServer((req, res) => {
  if (!['/', '/index.html'].includes(req.url.split('?')[0])) {
    res.writeHead(404).end();
    return;
  }
  try {
    execFileSync(process.execPath, [path.join(__dirname, 'build.js')]);
    const page = fs.readFileSync(path.join(__dirname, 'dist/index.html'));
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(page);
  } catch (err) {
    console.error(err.message);
    res.writeHead(500).end('Build failed. Check terminal output.');
  }
}).listen(port, '127.0.0.1', function () {
  console.log('PATWAL INDONESIA http://127.0.0.1:' + this.address().port);
});
