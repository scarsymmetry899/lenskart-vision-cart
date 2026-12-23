'use strict';

const { storeForCity } = require('../catalog');
const { HOME_EYE_TEST_FEE } = require('../config');

function nextSlots(now = new Date()) {
  const slots = [];
  for (let i = 1; i <= 3; i += 1) {
    const d = new Date(now);
    d.setDate(now.getDate() + i);
    const date = d.toISOString().slice(0, 10);
    slots.push({ date, window: '10:00–13:00' });
    slots.push({ date, window: '16:00–19:00' });
  }
  return slots;
}

async function homeEyeTestSkill(input = {}) {
  const started = Date.now();
  const city = input.city || input.intent?.city || 'Bengaluru';
  const store = storeForCity(input.catalog, city);
  const available = Boolean(store && (store.home_eye_test !== false));
  const pincode = input.pincode || store?.pincode || null;
  const slots = available ? nextSlots() : [];
  const fee = input.hasOrder ? 0 : HOME_EYE_TEST_FEE;
  return {
    skill: 'homeEyeTestSkill',
    ok: available,
    model_tier: 'deterministic',
    latency_ms: Date.now() - started,
    cost_inr: 0,
    output: {
      available,
      city: store?.city || city,
      pincode,
      store_name: store?.name || null,
      fee_inr: fee,
      free_with_order: true,
      slots,
      requires_hitl: true,
      proposal: available
        ? {
            type: 'book_home_eye_test',
            city: store.city,
            pincode,
            date: slots[0].date,
            window: slots[0].window,
            fee_inr: fee,
            label: `Lenskart Home Eye Test · ${store.city}${pincode ? ` ${pincode}` : ''} · ${slots[0].date} ${slots[0].window} · ${fee === 0 ? 'Free with order' : `₹${fee}`}`,
          }
        : null,
    },
  };
}

module.exports = { homeEyeTestSkill };
