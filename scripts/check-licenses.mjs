// Checks the licenses of all npm packages in package-lock.json, including tools (rules in
// licenses.mjs). Run with `npm run licenses`. The build additionally checks the packages that
// end up in the app, without exceptions.
import { readFileSync } from "node:fs";
import { ALLOWED, EXCEPTIONS, satisfies } from "./licenses.mjs";

const lock = JSON.parse(readFileSync(new URL("../package-lock.json", import.meta.url), "utf8"));
const problems = [];
const unusedExceptions = new Set(Object.keys(EXCEPTIONS));

for (const [path, pkg] of Object.entries(lock.packages)) {
  if (!path) continue; // the project itself
  const name = path.slice(path.lastIndexOf("node_modules/") + "node_modules/".length);
  const license = pkg.license;
  if (!license) {
    problems.push(`${name}@${pkg.version}: no license given`);
    continue;
  }
  if (satisfies(license, ALLOWED)) continue;
  const extra = EXCEPTIONS[name];
  if (extra && satisfies(license, new Set([...ALLOWED, ...extra]))) {
    unusedExceptions.delete(name);
    continue;
  }
  problems.push(`${name}@${pkg.version}: ${license}`);
}

for (const name of unusedExceptions) console.warn(`Note: the exception for ${name} is no longer needed.`);

if (problems.length > 0) {
  console.error("Licenses not allowed:\n  " + problems.join("\n  "));
  process.exit(1);
}
console.log(`Lizenzen in Ordnung (${Object.keys(lock.packages).length - 1} Pakete).`);
