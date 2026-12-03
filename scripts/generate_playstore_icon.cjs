const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

async function generate() {
  const root = path.join(__dirname, '..');
  const src = path.join(root, 'public', 'mobile', 'school_logo.png');
  const outPath = path.join(root, 'playstore_icon_512x512.png');

  if (!fs.existsSync(src)) {
    console.error('Source logo not found:', src);
    process.exit(1);
  }

  // Trim whitespace
  const trimmed = await sharp(src).trim().toBuffer();
  
  // Keyline size: 512 x 512 canvas. Artwork fits within ~400 x 400 with clean padding
  const logoTargetSize = 384; 
  const resizedLogo = await sharp(trimmed)
    .resize(logoTargetSize, logoTargetSize, {
      fit: 'contain',
      background: { r: 255, g: 255, b: 255, alpha: 0 }
    })
    .toBuffer();

  const meta = await sharp(resizedLogo).metadata();
  const left = Math.round((512 - meta.width) / 2);
  const top = Math.round((512 - meta.height) / 2);

  // Google Play Icon requires 512x512 square, 32-bit PNG, flat background (Google rounds it)
  await sharp({
    create: {
      width: 512,
      height: 512,
      channels: 4,
      background: { r: 255, g: 255, b: 255, alpha: 1 }
    }
  })
    .composite([{ input: resizedLogo, left, top }])
    .png()
    .toFile(outPath);

  console.log('Successfully generated Play Store 512x512 icon at:', outPath);
}

generate().catch(err => {
  console.error(err);
  process.exit(1);
});
