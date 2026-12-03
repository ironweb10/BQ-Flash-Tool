'use strict';

const fs = require('fs');
const path = require('path');

const MODELS = {
  'e5-4g': {
    id: 'e5-4g', name: 'BQ Aquaris E5 4G', family: 'vegetalte', qualcomm: true,
    chipset: 'MSM8916 (Snapdragon 410)', fwTokens: /e5[ _-]?4g/i,
  },
  e5s: {
    id: 'e5s', name: 'BQ Aquaris E5s', family: 'vegetalte', qualcomm: true,
    chipset: 'MSM8916T (Snapdragon 412)', fwTokens: /e5[ _-]?s(?![a-z0-9])/i,
  },
  'e5-hd': {
    id: 'e5-hd', name: 'BQ Aquaris E5 HD', family: 'vegetahd', qualcomm: false,
    chipset: 'MediaTek', fwTokens: /e5[ _-]?hd/i,
  },
};

function identify(summary) {
  if (!summary || !summary.ok) return null;
  const hay = [summary.model, summary.device, summary.productName, summary.brand]
    .filter(Boolean).join(' ').toLowerCase();

  if (/vegetahd|e5[ _-]?hd/.test(hay)) return { ...MODELS['e5-hd'], confidence: 'high' };

  if (/vegetalte|aquaris[ _-]?e5/.test(hay)) {
    if (/e5[ _-]?s(?![a-z0-9])/.test(hay)) return { ...MODELS.e5s, confidence: 'high' };
    if (/e5[ _-]?4g/.test(hay)) return { ...MODELS['e5-4g'], confidence: 'high' };
    if (summary.ramTotalMB) {
      return summary.ramTotalMB > 1400
        ? { ...MODELS.e5s, confidence: 'probable' }
        : { ...MODELS['e5-4g'], confidence: 'probable' };
    }
    return { ...MODELS['e5-4g'], confidence: 'probable' };
  }
  return null;
}

function firmwareMismatch(model, firmwarePath) {
  if (!model || !firmwarePath) return null;
  const base = path.basename(firmwarePath);
  const other = Object.values(MODELS).find((m) => m.id !== model.id && m.fwTokens.test(base));
  const same = model.fwTokens.test(base);
  return other && !same ? other.name : null;
}

class ModelCache {
  constructor(dir) {
    this.file = path.join(dir, 'models.json');
    try { this.data = JSON.parse(fs.readFileSync(this.file, 'utf8')); } catch (e) { this.data = {}; }
  }
  get(serial) {
    const rec = this.data[serial];
    return rec && MODELS[rec.id] ? { ...MODELS[rec.id], confidence: rec.confidence, remembered: true } : null;
  }
  set(serial, model) {
    if (!serial || !model) return;
    this.data[serial] = { id: model.id, confidence: model.confidence };
    try { fs.writeFileSync(this.file, JSON.stringify(this.data, null, 2)); } catch (e) {  }
  }
}

const strip = (m) => (m ? { id: m.id, name: m.name, family: m.family, qualcomm: m.qualcomm, chipset: m.chipset, confidence: m.confidence, remembered: !!m.remembered } : null);

module.exports = { MODELS, identify, firmwareMismatch, ModelCache, strip };
