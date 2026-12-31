// Rebuilds the two bundled sample .catcursor packs from the existing clay
// sprites in src/assets/sprites/. Run from the repo root:
//   node market-samples/build-samples.js
//
// A .catcursor file is plain JSON ("meow-cursor-pet-v1", see
// src/settings/app.js handleImportedFile / exportCurrentPet). The sprite is
// embedded as a single imageDataUrl, which is all the v1 format supports:
// the renderer draws that one image with per-state transforms.
'use strict';

const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');

const SAMPLES = [
  {
    file: 'onsen-capybara.catcursor',
    sprite: 'src/assets/sprites/capybara/idle.png',
    payload: {
      format: 'meow-cursor-pet-v1',
      nameEn: 'Onsen Capybara',
      nameZh: '温泉水豚',
      archetype: 'capybara',
      pattern: 'capybara',
      voice: 'squeak',
      pointerTheme: 'onsen_towel',
      petId: 'capybara',
      primaryColor: '#b67d4c',
      secondaryColor: '#6d472b',
      eyeRingColor: '#f48c20',
      shading: true,
      outlineEnabled: true,
      // Extra metadata: ignored by the current importer, read by the market.
      author: 'MeowCursor 示例 / Sample',
      version: '1.0.0',
      descriptionEn: 'Sample pack bundled with the market module. Clay capybara sprite in a .catcursor file.',
      descriptionZh: '随市场模块附带的示例包：软陶水豚精灵图打包成的 .catcursor 文件。',
      sample: true
    }
  },
  {
    file: 'cocoa-bunny.catcursor',
    sprite: 'src/assets/sprites/bunny/idle.png',
    payload: {
      format: 'meow-cursor-pet-v1',
      nameEn: 'Cocoa Bunny',
      nameZh: '可可垂耳兔',
      archetype: 'bunny',
      pattern: 'solid',
      voice: 'squeak',
      pointerTheme: 'carrot',
      petId: 'bunny',
      primaryColor: '#c78c5d',
      secondaryColor: '#f2c8bc',
      eyeRingColor: '#2e1d14',
      shading: true,
      outlineEnabled: true,
      author: 'MeowCursor 示例 / Sample',
      version: '1.0.0',
      descriptionEn: 'Sample pack bundled with the market module. Clay lop bunny sprite in a .catcursor file.',
      descriptionZh: '随市场模块附带的示例包：软陶垂耳兔精灵图打包成的 .catcursor 文件。',
      sample: true
    }
  }
];

for (const sample of SAMPLES) {
  const spritePath = path.join(root, sample.sprite);
  const png = fs.readFileSync(spritePath);
  // Sanity: refuse to pack anything that is not really a PNG.
  const isPng = png.length > 8 && png[0] === 0x89 && png[1] === 0x50 && png[2] === 0x4e && png[3] === 0x47;
  if (!isPng) throw new Error(`Not a PNG: ${sample.sprite}`);
  const payload = Object.assign({}, sample.payload, {
    imageDataUrl: 'data:image/png;base64,' + png.toString('base64')
  });
  const outPath = path.join(__dirname, sample.file);
  fs.writeFileSync(outPath, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  console.log(`${sample.file}: ${fs.statSync(outPath).size} bytes (sprite ${sample.sprite}, ${png.length} bytes)`);
}
