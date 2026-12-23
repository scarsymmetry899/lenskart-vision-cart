'use strict';

const { emptyGraph } = require('./contextGraph');
const { readJson, writeJson } = require('./storage');

function loadAll() {
  return readJson('sessions', {});
}

function persist(sessions) {
  writeJson('sessions', sessions);
}

function createSession(id) {
  const sessions = loadAll();
  const sessionId = id || `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  sessions[sessionId] = {
    id: sessionId,
    createdAt: new Date().toISOString(),
    messages: [],
    traces: [],
    graph: emptyGraph(),
    pendingHitl: null,
    lastGuard: null,
    economics: {
      turns: 0,
      cost_inr: 0,
      latency_ms: 0,
      gemini_enabled: Boolean(process.env.GEMINI_API_KEY),
      gemini_model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
      gemini_calls: 0,
      gemini_live: false,
      gemini_failures: 0,
    },
    ttsMuted: false,
  };
  persist(sessions);
  return sessions[sessionId];
}

function getSession(id) {
  const sessions = loadAll();
  if (id && sessions[id]) return sessions[id];
  return createSession(id);
}

function saveSession(session) {
  const sessions = loadAll();
  sessions[session.id] = session;
  persist(sessions);
  return session;
}

module.exports = { createSession, getSession, saveSession, loadAll };
