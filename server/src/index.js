'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { createApp } = require('./app');
const { PORT, ROOT } = require('./config');
const { storageInfo } = require('./storage');

function ensureClientBuild() {
  const dist = path.join(ROOT, 'client', 'dist', 'index.html');
  if (fs.existsSync(dist)) return;
  console.log('Client build missing — running npm run build:client');
  const result = spawnSync('npm', ['run', 'build:client'], { cwd: ROOT, stdio: 'inherit', shell: false });
  if (result.status !== 0) {
    console.warn('Client build failed; API will still start.');
  }
}

ensureClientBuild();
const app = createApp();
app.listen(PORT, () => {
  const store = storageInfo();
  console.log(`FitCart AI listening on http://127.0.0.1:${PORT}`);
  console.log(`Storage mode: ${store.mode}${store.dir ? ` (${store.dir})` : ''}`);
  console.log(`Gemini enhancement: ${process.env.GEMINI_API_KEY ? 'enabled' : 'off (deterministic skills)'}`);
});
