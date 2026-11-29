#!/usr/bin/env node
/**
 * Renders the mockup screens in design/canvas/*.dc.html to PNG references in design/screens/.
 *
 * The canvas files use a small template runtime ({{expr}}, <sc-for>, <sc-if>, a DCLogic class
 * with renderVals()). This script evaluates them in Chromium with a minimal shim of that runtime,
 * in each screen's initial state. The 3D cup is not rendered (its three.js bundle is not part of
 * the canvas files), so the cup area stays empty.
 *
 * Usage: node scripts/render-canvas.mjs   (needs network for Google Fonts)
 */
import { mkdir } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import { chromium } from "@playwright/test";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const canvasDir = path.join(root, "design/canvas");
const outDir = path.join(root, "design/screens");

const screens = ["Main", "Detail", "Ajouter", "Profil", "Minuteur", "Ecrire", "Equipement"];

/** Runs in the page: expands the canvas templates in place. */
function expandTemplates() {
  class DCLogic {
    constructor() {
      this.state = null;
    }
    setState() {}
  }
  const src = document.querySelector('script[type="text/x-dc"]')?.textContent ?? "";
  const Component = new Function("DCLogic", `${src}\nreturn Component;`)(DCLogic);
  const vals = new Component().renderVals();

  const evaluate = (expr, scope) =>
    new Function("scope", `with (scope) { return (${expr}); }`)(scope);
  const fill = (text, scope) =>
    text.replace(/\{\{([\s\S]+?)\}\}/g, (_, expr) => {
      const v = evaluate(expr, scope);
      return v == null ? "" : String(v);
    });
  const exprOf = (attr) => attr.replace(/^\s*\{\{([\s\S]+?)\}\}\s*$/, "$1");

  const walk = (node, scope) => {
    if (node.nodeType === Node.TEXT_NODE) {
      if (node.textContent.includes("{{")) node.textContent = fill(node.textContent, scope);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const tag = node.tagName.toLowerCase();

    if (tag === "sc-for") {
      const list = evaluate(exprOf(node.getAttribute("list")), scope) ?? [];
      const as = node.getAttribute("as");
      const parent = node.parentNode;
      for (const item of list) {
        for (const child of [...node.childNodes]) {
          const clone = child.cloneNode(true);
          parent.insertBefore(clone, node);
          walk(clone, { ...scope, [as]: item });
        }
      }
      node.remove();
      return;
    }

    if (tag === "sc-if") {
      const ok = evaluate(exprOf(node.getAttribute("value")), scope);
      const parent = node.parentNode;
      if (ok) {
        for (const child of [...node.childNodes]) {
          parent.insertBefore(child, node);
          walk(child, scope);
        }
      }
      node.remove();
      return;
    }

    for (const attr of [...node.attributes]) {
      if (!attr.value.includes("{{")) continue;
      if (/^on/i.test(attr.name) || attr.name === "ref" || attr.name.startsWith("hint-")) {
        node.removeAttribute(attr.name);
      } else {
        node.setAttribute(attr.name, fill(attr.value, scope));
      }
    }
    for (const child of [...node.childNodes]) walk(child, scope);
  };

  const host = document.querySelector("x-dc");
  for (const child of [...host.childNodes]) walk(child, vals);
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await mkdir(outDir, { recursive: true });

for (const name of screens) {
  const file = pathToFileURL(path.join(canvasDir, `${name}.dc.html`)).href;
  await page.goto(file, { waitUntil: "load" });
  await page.addStyleTag({
    content: "*,*::before,*::after{transition:none!important;animation:none!important}",
  });
  await page.evaluate(expandTemplates);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  const frame = page.locator("x-dc > div").first();
  await frame.screenshot({ path: path.join(outDir, `${name}.png`) });
  console.log(`design/screens/${name}.png`);
}

await browser.close();
