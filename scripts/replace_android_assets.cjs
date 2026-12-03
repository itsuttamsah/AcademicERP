/**
 * replace_android_assets.cjs
 * Resizes school_logo.png into all Android mipmap launcher icon sizes (legacy + adaptive)
 * and generates clean white Screen 1 splash drawables with the school logo centered.
 *
 * Run: node scripts/replace_android_assets.cjs
 */

const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const LOGO_SRC = path.join(ROOT, 'public', 'mobile', 'school_logo.png');
const RES = path.join(ROOT, 'android', 'app', 'src', 'main', 'res');

// Legacy icon sizes (48dp base)
// Adaptive foreground sizes (108dp base, with safe zone centered ~52dp so logo has clean padding in squircles)
const mipmapConfigs = [
  { folder: 'mipmap-mdpi',    iconSize: 48,  fgSize: 108, fgLogoSize: 52 },
  { folder: 'mipmap-hdpi',    iconSize: 72,  fgSize: 162, fgLogoSize: 78 },
  { folder: 'mipmap-xhdpi',   iconSize: 96,  fgSize: 216, fgLogoSize: 104 },
  { folder: 'mipmap-xxhdpi',  iconSize: 144, fgSize: 324, fgLogoSize: 156 },
  { folder: 'mipmap-xxxhdpi', iconSize: 192, fgSize: 432, fgLogoSize: 208 },
];

const splashSizes = [
  // Portrait (Screen 1 fallback)
  { folder: 'drawable-port-mdpi',    w: 320,  h: 480,  isLand: false },
  { folder: 'drawable-port-hdpi',    w: 480,  h: 720,  isLand: false },
  { folder: 'drawable-port-xhdpi',   w: 720,  h: 1280, isLand: false },
  { folder: 'drawable-port-xxhdpi',  w: 960,  h: 1600, isLand: false },
  { folder: 'drawable-port-xxxhdpi', w: 1280, h: 1920, isLand: false },
  // Landscape
  { folder: 'drawable-land-mdpi',    w: 480,  h: 320,  isLand: true  },
  { folder: 'drawable-land-hdpi',    w: 720,  h: 480,  isLand: true  },
  { folder: 'drawable-land-xhdpi',   w: 1280, h: 720,  isLand: true  },
  { folder: 'drawable-land-xxhdpi',  w: 1600, h: 960,  isLand: true  },
  { folder: 'drawable-land-xxxhdpi', w: 1920, h: 1280, isLand: true  },
  // Fallback root drawable
  { folder: 'drawable',              w: 1080, h: 1920, isLand: false },
];

async function run() {
  console.log('\n═══════════════════════════════════════════════');
  console.log('  Android School Logo & Screen 1 Generator');
  console.log('═══════════════════════════════════════════════\n');

  if (!fs.existsSync(LOGO_SRC)) {
    throw new Error(`School logo not found at: ${LOGO_SRC}`);
  }

  // Trim outer whitespace so the logo artwork is prominent and un-shrunk
  const trimmedLogoBuffer = await sharp(LOGO_SRC).trim().toBuffer();
  const trimmedMeta = await sharp(trimmedLogoBuffer).metadata();
  console.log(`📸 Loaded school_logo.png (trimmed dimensions: ${trimmedMeta.width}×${trimmedMeta.height}px)\n`);

  // ── 1. LAUNCHER ICONS (Mobile Screen App Icon) ──────────────────────────
  console.log('📱 Generating launcher icons (ic_launcher, ic_launcher_round, ic_launcher_foreground)...');
  for (const { folder, iconSize, fgSize, fgLogoSize } of mipmapConfigs) {
    const dir = path.join(RES, folder);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    const outLauncher = path.join(dir, 'ic_launcher.png');
    const outRound    = path.join(dir, 'ic_launcher_round.png');
    const outFg       = path.join(dir, 'ic_launcher_foreground.png');

    // 1a. Standard legacy square launcher (white background with logo centered with ~60% size)
    const legacyLogoSize = Math.round(iconSize * 0.60);
    const resizedLogoLegacy = await sharp(trimmedLogoBuffer)
      .resize(legacyLogoSize, legacyLogoSize, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 0 } })
      .toBuffer();
    const metaLegacy = await sharp(resizedLogoLegacy).metadata();
    const leftLegacy = Math.floor((iconSize - metaLegacy.width) / 2);
    const topLegacy  = Math.floor((iconSize - metaLegacy.height) / 2);

    await sharp({
      create: {
        width: iconSize,
        height: iconSize,
        channels: 4,
        background: { r: 255, g: 255, b: 255, alpha: 1 }
      }
    })
      .composite([{ input: resizedLogoLegacy, left: leftLegacy, top: topLegacy }])
      .png()
      .toFile(outLauncher);

    // 1b. Circular launcher (pure white circle with logo centered)
    const circleSvg = Buffer.from(
      `<svg width="${iconSize}" height="${iconSize}"><circle cx="${iconSize/2}" cy="${iconSize/2}" r="${iconSize/2}" fill="#ffffff"/></svg>`
    );
    await sharp(circleSvg)
      .composite([{ input: resizedLogoLegacy, left: leftLegacy, top: topLegacy }])
      .png()
      .toFile(outRound);

    // 1c. Adaptive Foreground (108dp canvas, logo safely in center zone on transparent canvas)
    // Combined with white adaptive background, Android renders a pure white icon with the school logo.
    const resizedFgLogo = await sharp(trimmedLogoBuffer)
      .resize(fgLogoSize, fgLogoSize, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 0 } })
      .toBuffer();
    const metaFg = await sharp(resizedFgLogo).metadata();
    const leftFg = Math.floor((fgSize - metaFg.width) / 2);
    const topFg  = Math.floor((fgSize - metaFg.height) / 2);

    await sharp({
      create: {
        width: fgSize,
        height: fgSize,
        channels: 4,
        background: { r: 255, g: 255, b: 255, alpha: 0 }
      }
    })
      .composite([{ input: resizedFgLogo, left: leftFg, top: topFg }])
      .png()
      .toFile(outFg);

    console.log(`  ✅ ${folder.padEnd(20)} square/round: ${iconSize}×${iconSize}px, adaptive fg: ${fgSize}×${fgSize}px`);
  }

  // ── 2. SCREEN 1 SPLASH DRAWABLES (White Background + School Logo) ────────
  console.log('\n🖼️  Generating Screen 1 splash drawables with white background...');
  for (const { folder, w, h, isLand } of splashSizes) {
    const dir = path.join(RES, folder);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    const out = path.join(dir, 'splash.png');

    // Logo size: ~55% screen width in portrait, ~38% screen height in landscape
    const maxLogoW = isLand ? Math.min(Math.round(h * 0.45 * (trimmedMeta.width / trimmedMeta.height)), Math.round(w * 0.45))
                           : Math.min(Math.round(w * 0.58), 600);
    const maxLogoH = isLand ? Math.round(h * 0.42)
                           : Math.min(Math.round(maxLogoW * (trimmedMeta.height / trimmedMeta.width)), Math.round(h * 0.35));

    const resizedSplashLogo = await sharp(trimmedLogoBuffer)
      .resize(maxLogoW, maxLogoH, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } })
      .toBuffer();

    const sMeta = await sharp(resizedSplashLogo).metadata();
    const sLeft = Math.floor((w - sMeta.width) / 2);
    const sTop  = Math.floor((h - sMeta.height) / 2);

    await sharp({
      create: {
        width: w,
        height: h,
        channels: 4,
        background: { r: 255, g: 255, b: 255, alpha: 1 }
      }
    })
      .composite([{ input: resizedSplashLogo, left: sLeft, top: sTop }])
      .png()
      .toFile(out);

    console.log(`  ✅ ${folder.padEnd(26)} ${w}×${h}px (logo: ${sMeta.width}×${sMeta.height}px on #FFFFFF)`);
  }

  // ── 3. SANITIZE XML CONFIGURATIONS ───────────────────────────────────────
  // Adaptive background color
  const colorBgPath = path.join(RES, 'values', 'ic_launcher_background.xml');
  fs.writeFileSync(
    colorBgPath,
    `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <!-- Clean white background for adaptive icon -->\n    <color name="ic_launcher_background">#FFFFFF</color>\n</resources>\n`,
    'utf8'
  );
  console.log('\n✅  Updated values/ic_launcher_background.xml to #FFFFFF');

  // Vector background drawable
  const drawableBgPath = path.join(RES, 'drawable', 'ic_launcher_background.xml');
  if (fs.existsSync(drawableBgPath)) {
    const cleanWhiteBgXml = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="#FFFFFF"
        android:pathData="M0,0h108v108h-108z" />
</vector>
`;
    fs.writeFileSync(drawableBgPath, cleanWhiteBgXml, 'utf8');
    console.log('✅  Updated drawable/ic_launcher_background.xml (set to #FFFFFF)');
  }

  // Ensure values/styles.xml has white background on Screen 1
  const stylesPath = path.join(RES, 'values', 'styles.xml');
  if (fs.existsSync(stylesPath)) {
    let styles = fs.readFileSync(stylesPath, 'utf8');
    styles = styles.replace(
      /<style name="AppTheme\.NoActionBarLaunch"[^>]*>[\s\S]*?<\/style>/,
      `<style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen">
        <item name="android:windowBackground">@android:color/white</item>
        <item name="windowSplashScreenBackground">@android:color/white</item>
        <item name="windowSplashScreenAnimatedIcon">@mipmap/ic_launcher_foreground</item>
        <item name="windowSplashScreenIconBackgroundColor">@android:color/white</item>
        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>
    </style>`
    );
    fs.writeFileSync(stylesPath, styles, 'utf8');
    console.log('✅  Verified values/styles.xml (Screen 1 white background)');
  }

  // Ensure values-v31/styles.xml has white background on Screen 1
  const stylesV31Path = path.join(RES, 'values-v31', 'styles.xml');
  const stylesV31Content = `<?xml version="1.0" encoding="utf-8"?>
<!--
  Android 12+ (API 31+) SplashScreen API overrides.
  Screen 1: White background + school_logo icon centered.
-->
<resources>
    <style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen">
        <!-- White background -->
        <item name="windowSplashScreenBackground">@android:color/white</item>
        <!-- School logo foreground icon centered on white background -->
        <item name="windowSplashScreenAnimatedIcon">@mipmap/ic_launcher_foreground</item>
        <!-- White card background behind the icon -->
        <item name="windowSplashScreenIconBackgroundColor">@android:color/white</item>
        <!-- Theme once WebView is ready -->
        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>
    </style>
</resources>
`;
  fs.writeFileSync(stylesV31Path, stylesV31Content, 'utf8');
  console.log('✅  Verified values-v31/styles.xml (Screen 1 white background)');

  console.log('\n═══════════════════════════════════════════════');
  console.log('  All launcher & Screen 1 assets updated successfully!');
  console.log('═══════════════════════════════════════════════\n');
}

run().catch(err => {
  console.error('\n❌ ERROR:', err);
  process.exit(1);
});
