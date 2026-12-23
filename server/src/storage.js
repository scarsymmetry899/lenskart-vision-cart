'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { ROOT } = require('./config');

function canWrite(dir) {
  try {
    fs.mkdirSync(dir, { recursive: true });
    const probe = path.join(dir, `.write-probe-${process.pid}`);
    fs.writeFileSync(probe, 'ok');
    fs.unlinkSync(probe);
    return true;
  } catch {
    return false;
  }
}

function resolveWritableDir() {
  const candidates = [
    path.join(ROOT, 'data', 'runtime'),
    path.join(os.tmpdir(), 'fitcart-ai'),
  ];
  for (const dir of candidates) {
    if (canWrite(dir)) return { dir, mode: dir.includes('fitcart-ai') && dir.startsWith(os.tmpdir()) ? 'tmp' : 'disk' };
  }
  return { dir: null, mode: 'memory' };
}

const resolved = resolveWritableDir();
const memory = new Map();

function fileFor(key) {
  if (!resolved.dir) return null;
  return path.join(resolved.dir, `${key}.json`);
}

function readJson(key, fallback) {
  if (memory.has(key)) return memory.get(key);
  const file = fileFor(key);
  if (file && fs.existsSync(file)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
      memory.set(key, parsed);
      return parsed;
    } catch {
      return fallback;
    }
  }
  return fallback;
}

function writeJson(key, value) {
  memory.set(key, value);
  const file = fileFor(key);
  if (!file) return { persisted: false, mode: resolved.mode };
  try {
    fs.writeFileSync(file, JSON.stringify(value, null, 2));
    return { persisted: true, mode: resolved.mode };
  } catch {
    return { persisted: false, mode: 'memory' };
  }
}

function storageInfo() {
  return { mode: resolved.mode, dir: resolved.dir };
}

module.exports = { readJson, writeJson, storageInfo, resolveWritableDir };
