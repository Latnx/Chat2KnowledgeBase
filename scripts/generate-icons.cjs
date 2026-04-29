const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

const iconDir = path.join(__dirname, 'public', 'icon');
fs.mkdirSync(iconDir, { recursive: true });

const sizes = [16, 32, 48, 96, 128];

async function generateIcon(size) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <defs>
      <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" style="stop-color:#6366f1"/>
        <stop offset="100%" style="stop-color:#818cf8"/>
      </linearGradient>
    </defs>
    <rect width="${size}" height="${size}" rx="${Math.round(size * 0.22)}" fill="url(#bg)"/>
    <rect x="${size * 0.2}" y="${size * 0.2}" width="${size * 0.35}" height="${size * 0.45}" rx="${size * 0.06}" fill="white" opacity="0.9"/>
    <rect x="${size * 0.45}" y="${size * 0.32}" width="${size * 0.35}" height="${size * 0.25}" rx="${size * 0.04}" fill="white" opacity="0.7"/>
    <rect x="${size * 0.22}" y="${size * 0.45}" width="${size * 0.56}" height="${size * 0.04}" rx="${size * 0.02}" fill="white" opacity="0.5"/>
    <rect x="${size * 0.22}" y="${size * 0.53}" width="${size * 0.4}" height="${size * 0.04}" rx="${size * 0.02}" fill="white" opacity="0.3"/>
    <rect x="${size * 0.22}" y="${size * 0.61}" width="${size * 0.48}" height="${size * 0.04}" rx="${size * 0.02}" fill="white" opacity="0.2"/>
  </svg>`;

  const outPath = path.join(iconDir, `${size}.png`);
  await sharp(Buffer.from(svg)).resize(size, size).png().toFile(outPath);
  console.log(`  Created ${size}.png (${(fs.statSync(outPath).size / 1024).toFixed(1)}KB)`);
}

(async () => {
  console.log('Generating ChatToNote icons...');
  for (const size of sizes) {
    await generateIcon(size);
  }
  console.log('Done.');
})();
