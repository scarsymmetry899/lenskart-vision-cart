'use strict';

const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const from = path.join(root, 'client', 'dist');
const to = path.join(root, 'public');

if (!fs.existsSync(path.join(from, 'index.html'))) {
  console.error('Client build missing: client/dist/index.html');
  process.exit(1);
}

fs.rmSync(to, { recursive: true, force: true });
fs.cpSync(from, to, { recursive: true });
console.log('Copied client build to public/');
