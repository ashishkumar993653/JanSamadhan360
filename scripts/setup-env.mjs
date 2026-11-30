import { chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";

const envPath = ".env";
const defaults = {
  GEMINI_API_KEY: "",
  GEMINI_MODEL: "",
  SESSION_SECRET: randomBytes(48).toString("base64url"),
  DATABASE_URL: "postgresql://USER:PASSWORD@HOST:5432/jansamadhan360?sslmode=require",
};

const lines = (existsSync(envPath) ? readFileSync(envPath, "utf8") : "").split(/\r?\n/);
const keyPattern = (key) => new RegExp(`^\\s*${key}\\s*=`);
const getValue = (key) => {
  const line = lines.find((candidate) => keyPattern(key).test(candidate));
  if (!line) return undefined;
  const raw = line.slice(line.indexOf("=") + 1).trim();
  return raw.length >= 2 && ((raw.startsWith('"') && raw.endsWith('"')) || (raw.startsWith("'") && raw.endsWith("'")))
    ? raw.slice(1, -1)
    : raw;
};

let changed = false;
for (const [key, defaultValue] of Object.entries(defaults)) {
  const currentValue = getValue(key);
  const needsSecretRotation = key === "SESSION_SECRET" && (
    !currentValue || Buffer.byteLength(currentValue, "utf8") < 32 || /^(replace_with_|your_|change_me)/i.test(currentValue)
  );
  if (currentValue === undefined || needsSecretRotation) {
    const newValue = needsSecretRotation ? randomBytes(48).toString("base64url") : defaultValue;
    const index = lines.findIndex((line) => keyPattern(key).test(line));
    const replacement = `${key}=${newValue}`;
    if (index >= 0) lines[index] = replacement;
    else lines.push(replacement);
    changed = true;
  }
}

const output = `${lines.join("\n").trimEnd()}\n`;
if (changed || !existsSync(envPath)) {
  writeFileSync(envPath, output, { mode: 0o600 });
  console.log(`Created/updated ${envPath}; a missing or unsafe SESSION_SECRET was replaced.`);
} else {
  // Keep local credentials private even when the file already existed.
  writeFileSync(envPath, output, { mode: 0o600 });
  console.log(`${envPath} already contains all required variables; no secrets changed.`);
}
chmodSync(envPath, 0o600);
console.log("Set GEMINI_API_KEY in .env to enable Gemini image analysis. Never commit or share .env.");
