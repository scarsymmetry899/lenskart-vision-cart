'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

if (!process.env.FITCART_LOCAL_DATA_DIR) {
  process.env.FITCART_LOCAL_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'fitcart-test-'));
}
