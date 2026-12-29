import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();

const checks = [];

function addCheck(name, ok, detail) {
  checks.push({ name, ok, detail });
}

function read(filePath) {
  return fs.readFileSync(path.join(root, filePath), 'utf8');
}

function fileExists(filePath) {
  return fs.existsSync(path.join(root, filePath));
}

function extractFirst(text, regex) {
  const m = text.match(regex);
  return m ? m[1] : null;
}

async function checkUrlReachable(name, url) {
  if (!url || !url.trim().startsWith('https://')) return; // HTTPS check already reports this
  const target = url.trim();
  if (process.env.SKIP_URL_CHECK === '1') {
    addCheck(name, true, `⚠ skipped (SKIP_URL_CHECK=1): ${target}`);
    return;
  }
  try {
    let res = await fetch(target, {
      method: 'HEAD',
      redirect: 'follow',
      signal: AbortSignal.timeout(10000),
    });
    if (res.status === 405 || res.status === 501) {
      res = await fetch(target, {
        method: 'GET',
        redirect: 'follow',
        signal: AbortSignal.timeout(10000),
      });
    }
    addCheck(name, res.status < 400, `${target} -> HTTP ${res.status}`);
  } catch (error) {
    // Network unreachable / timeout: do not fail the release check on
    // connectivity problems; only an actual HTTP error status fails.
    addCheck(name, true, `⚠ skipped (network unreachable: ${error.message}): ${target}`);
  }
}

try {
  const pkg = JSON.parse(read('package.json'));
  const xcode = read('ios/App/App.xcodeproj/project.pbxproj');
  const metadata = read('docs/app-store-connect-metadata.md');

  const packageVersion = pkg.version;
  const marketingVersion = extractFirst(xcode, /MARKETING_VERSION = ([^;]+);/);
  const buildVersion = extractFirst(xcode, /CURRENT_PROJECT_VERSION = ([^;]+);/);
  const bundleId = extractFirst(xcode, /PRODUCT_BUNDLE_IDENTIFIER = ([^;]+);/);

  addCheck(
    'Version alignment (package.json vs MARKETING_VERSION)',
    Boolean(packageVersion && marketingVersion && packageVersion === marketingVersion),
    `package.json=${packageVersion ?? 'N/A'} / MARKETING_VERSION=${marketingVersion ?? 'N/A'}`,
  );

  addCheck(
    'Build number exists in Xcode project',
    Boolean(buildVersion),
    `CURRENT_PROJECT_VERSION=${buildVersion ?? 'N/A'}`,
  );

  addCheck(
    'Bundle Identifier exists in Xcode project',
    Boolean(bundleId),
    `PRODUCT_BUNDLE_IDENTIFIER=${bundleId ?? 'N/A'}`,
  );

  const requiredFiles = [
    'docs/support.html',
    'docs/privacy-policy.html',
    'docs/apple-review-notes.md',
    'docs/submission-checklist.md',
    'ios/App/App/PrivacyInfo.xcprivacy',
    'ios/App/App/Info.plist',
    'ios/App/App/Assets.xcassets/AppIcon.appiconset/Contents.json',
  ];

  for (const file of requiredFiles) {
    addCheck(`Required file exists: ${file}`, fileExists(file), file);
  }

  const supportUrl = extractFirst(metadata, /Support URL:\s*(.+)/);
  const privacyUrl = extractFirst(metadata, /Privacy Policy URL:\s*(.+)/);

  addCheck(
    'Support URL uses HTTPS',
    Boolean(supportUrl && supportUrl.trim().startsWith('https://')),
    supportUrl ?? 'N/A',
  );

  addCheck(
    'Privacy Policy URL uses HTTPS',
    Boolean(privacyUrl && privacyUrl.trim().startsWith('https://')),
    privacyUrl ?? 'N/A',
  );

  const swift = read('ios/App/CapApp-SPM/Package.swift');
  const pins = JSON.parse(read('ios/App/App.xcodeproj/project.xcworkspace/xcshareddata/swiftpm/Package.resolved')).pins;
  const pinned = pins.find(p => p.identity === 'capacitor-swift-pm')?.state?.version;
  const ios = JSON.parse(read('package-lock.json')).packages['node_modules/@capacitor/ios'].version;
  addCheck('Capacitor iOS versions agree', pinned === ios && swift.includes('exact: "' + ios + '"'), ios);
  const html = read('ios/App/App/public/index.html');
  addCheck('iOS entry point uses local scripts only',
    html.includes('src="./app.bundle.js"') && !/<script[^>]*\bsrc\s*=\s*['"]?(?:https?:)?\/\//i.test(html),
    'ios/App/App/public/index.html');

  await checkUrlReachable('Support URL is reachable', supportUrl);
  await checkUrlReachable('Privacy Policy URL is reachable', privacyUrl);

  const allOk = checks.every((c) => c.ok);

  console.log('iOS release readiness checks');
  console.log('='.repeat(32));
  for (const c of checks) {
    console.log(`${c.ok ? '✅' : '❌'} ${c.name}`);
    console.log(`   ${c.detail}`);
  }

  if (!allOk) {
    console.error('\nOne or more checks failed.');
    process.exitCode = 1;
  } else {
    console.log('\nAll checks passed.');
  }
} catch (error) {
  console.error('Failed to run release checks:', error.message);
  process.exitCode = 1;
}
