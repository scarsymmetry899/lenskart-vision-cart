'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const express = require('express');
const { createApp } = require('./server/src/app');
const { PORT, ROOT } = require('./server/src/config');
const { storageInfo } = require('./server/src/storage');

function ensureClientBuild() {
  const built = path.join(ROOT, 'public', 'index.html');
  const dist = path.join(ROOT, 'client', 'dist', 'index.html');
  if (fs.existsSync(built) || fs.existsSync(dist)) return;
  const result = spawnSync('npm', ['run', 'build'], { cwd: ROOT, stdio: 'inherit', shell: false });
  if (result.status !== 0) {
    console.warn('Client build failed; API will still start.');
  }
}

ensureClientBuild();
const app = createApp();

if (require.main === module && !process.env.VERCEL) {
  app.listen(PORT, () => {
    const store = storageInfo();
    console.log(`FitCart AI listening on http://127.0.0.1:${PORT}`);
    console.log(`Storage mode: ${store.mode}${store.dir ? ` (${store.dir})` : ''}`);
    console.log(`Gemini enhancement: ${process.env.GEMINI_API_KEY ? 'enabled' : 'off (deterministic skills)'}`);
  });
}

module.exports = app;
