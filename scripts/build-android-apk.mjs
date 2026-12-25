import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const androidDir = path.join(root, "android");
const builtApk = path.join(androidDir, "app", "build", "outputs", "apk", "debug", "app-debug.apk");
const targetApk = path.join(root, "SVC-debug.apk");

const jbrCandidates = [
  process.env.JAVA_HOME,
  "C:\\Program Files\\Android\\Android Studio1\\jbr",
  "C:\\Program Files\\Android\\Android Studio\\jbr",
].filter(Boolean);

const javaHome = jbrCandidates.find((p) => fs.existsSync(path.join(p, "bin", "java.exe")));
const androidHome =
  process.env.ANDROID_HOME ||
  (process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, "Android", "Sdk") : "");

const env = {
  ...process.env,
  ...(javaHome ? { JAVA_HOME: javaHome } : {}),
  ...(androidHome && fs.existsSync(androidHome) ? { ANDROID_HOME: androidHome } : {}),
};

execSync("npx cap sync android", { cwd: root, env, stdio: "inherit" });
const gradlew = process.platform === "win32" ? ".\\gradlew.bat" : "./gradlew";
execSync(`${gradlew} assembleDebug --no-daemon`, { cwd: androidDir, env, stdio: "inherit" });

fs.copyFileSync(builtApk, targetApk);
const sizeMb = (fs.statSync(targetApk).size / (1024 * 1024)).toFixed(2);
console.log(`\nCopied APK to: ${targetApk} (${sizeMb} MB)`);
