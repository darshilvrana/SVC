import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

const capCfg = read("capacitor.config.ts");
const manifest = read("android/app/src/main/AndroidManifest.xml");
const netSec = read("android/app/src/main/res/xml/network_security_config.xml");
const bridge = read("src/components/providers/NativeAppBridge.tsx");
const offline = read("capacitor-web/index.html");
const pkg = JSON.parse(read("package.json"));

check("capacitor.config.ts configures approved appId, HTTPS origin, and disables debug/cleartext", () => {
  assert.ok(capCfg.includes('appId: "in.shreevidhya.svc"'));
  assert.ok(capCfg.includes('appName: "Shree Vidhya Coaching Classes"'));
  assert.ok(capCfg.includes('webDir: "capacitor-web"'));
  assert.ok(capCfg.includes('url: PRODUCTION_ORIGIN'));
  assert.ok(capCfg.includes("https://svc-three.vercel.app"));
  assert.ok(capCfg.includes("cleartext: false"));
  assert.ok(capCfg.includes("allowMixedContent: false"));
  assert.ok(capCfg.includes("webContentsDebuggingEnabled: false"));
  assert.ok(capCfg.includes('errorPath: "index.html"'));
});

check("AndroidManifest enforces HTTPS-only, disables backups, and requests minimal permissions", () => {
  assert.ok(manifest.includes('android:allowBackup="false"'));
  assert.ok(manifest.includes('android:fullBackupContent="false"'));
  assert.ok(manifest.includes('android:usesCleartextTraffic="false"'));
  assert.ok(manifest.includes('android:networkSecurityConfig="@xml/network_security_config"'));
  assert.ok(manifest.includes("android.permission.INTERNET"));
  assert.ok(manifest.includes("android.permission.ACCESS_NETWORK_STATE"));
  assert.ok(!manifest.includes("ACCESS_FINE_LOCATION"));
  assert.ok(!manifest.includes("READ_CONTACTS"));
  assert.ok(!manifest.includes("RECORD_AUDIO"));
  assert.ok(!manifest.includes("CAMERA"));
});

check("network_security_config blocks cleartext and trusts system CAs only", () => {
  assert.ok(netSec.includes('cleartextTrafficPermitted="false"'));
  assert.ok(netSec.includes('<certificates src="system" />'));
  assert.ok(!netSec.includes('src="user"'));
  assert.ok(netSec.includes("svc-three.vercel.app"));
});

check("NativeAppBridge guards web browsers, handles back button, connectivity, resume, and external links", () => {
  assert.ok(bridge.includes("Capacitor.isNativePlatform()"));
  assert.ok(bridge.includes("/api/health"));
  assert.ok(bridge.includes("backend_unreachable"));
  assert.ok(bridge.includes("networkStatusChange"));
  assert.ok(bridge.includes("backButton"));
  assert.ok(bridge.includes('[role="dialog"][aria-modal="true"]'));
  assert.ok(bridge.includes("appStateChange"));
  assert.ok(bridge.includes("Browser.open"));
  const bridgeCode = bridge.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  assert.ok(!/localStorage|sessionStorage/.test(bridgeCode));
  assert.ok(!/SUPABASE_SERVICE_ROLE_KEY|DATABASE_URL/.test(bridgeCode));
});

check("offline fallback shell uses Royal Indigo & Gold branding and safe health retry", () => {
  assert.ok(offline.includes("#0b1b5b") || offline.includes("#0B1B5B"));
  assert.ok(offline.includes("#f4b400") || offline.includes("#F4B400"));
  assert.ok(offline.includes("https://svc-three.vercel.app"));
  assert.ok(offline.includes("/api/health"));
  assert.ok(fs.existsSync(path.join(root, "capacitor-web/icon.svg")));
});

check("package.json has Capacitor scripts and compatible dependencies", () => {
  assert.ok(pkg.scripts["cap:sync"]);
  assert.ok(pkg.scripts["cap:open:android"]);
  assert.ok(pkg.dependencies["@capacitor/core"]);
  assert.ok(pkg.dependencies["@capacitor/android"]);
  assert.ok(pkg.dependencies["@capacitor/app"]);
  assert.ok(pkg.dependencies["@capacitor/network"]);
  assert.ok(pkg.dependencies["@capacitor/status-bar"]);
  assert.ok(pkg.dependencies["@capacitor/splash-screen"]);
  assert.ok(pkg.dependencies["@capacitor/browser"]);
  assert.ok(pkg.devDependencies["@capacitor/cli"]);
});

check("android/.gitignore protects keystore files and no secrets exist in android/", () => {
  const androidGitignore = read("android/.gitignore");
  assert.ok(androidGitignore.includes("*.jks"));
  assert.ok(androidGitignore.includes("*.keystore"));
  const strings = read("android/app/src/main/res/values/strings.xml");
  assert.ok(strings.includes("in.shreevidhya.svc"));
  assert.ok(strings.includes("Shree Vidhya Coaching Classes"));
  assert.ok(!/SUPABASE_SERVICE_ROLE_KEY|DATABASE_URL|postgresql:\/\//.test(strings));
});

console.log(`\nALL ${passed} PHASE 6A CAPACITOR ANDROID CHECKS PASSED`);
