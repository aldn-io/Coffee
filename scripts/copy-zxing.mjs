#!/usr/bin/env node
/**
 * Serves the barcode decoder's WebAssembly from our own origin (public/zxing/) instead of the
 * public CDN the library defaults to. Runs on `npm install` (postinstall).
 */
import { copyFileSync, existsSync, mkdirSync } from "node:fs";

const src = "node_modules/zxing-wasm/dist/reader/zxing_reader.wasm";
if (existsSync(src)) {
  mkdirSync("public/zxing", { recursive: true });
  copyFileSync(src, "public/zxing/zxing_reader.wasm");
}
