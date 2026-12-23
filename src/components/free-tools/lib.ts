/* Loads the open-source libraries the tools use from jsDelivr, in the visitor's browser, only when a tool needs them
   (nothing extra in the site's bundle): pdf-lib (MIT), PDF.js (Apache-2.0), JSZip (MIT), qrcode-generator (MIT) and
   Transformers.js (Apache-2.0). */

/* eslint-disable @typescript-eslint/no-explicit-any */
const CDN = "https://cdn.jsdelivr.net/npm";
const loaded = new Map<string, Promise<any>>();

// Fingerprints of the exact library files. If a file on the CDN is ever changed, the browser refuses to run it.
const SEAL: Record<string, string> = {
  PDFLib: "sha384-weMABwrltA6jWR8DDe9Jp5blk+tZQh7ugpCsF3JwSA53WZM9/14PjS5LAJNHNjAI",
  JSZip: "sha384-+mbV2IY1Zk/X1p/nWllGySJSUN8uMs+gUAN10Or95UBH0fpj6GfKgPmgC5EXieXG",
  qrcode: "sha384-8FWZA6BGMXhsfO+BLtrJK0We6gg5o1JyO8xQm6peWDEUs17ACA5ziE/NIAkl9z2k",
  pdfjsLib: "sha384-/1qUCSGwTur9vjf/z9lmu/eCUYbpOTgSjmpbMQZ1/CtX2v/WcAIKqRv+U1DUCG6e",
};

function script(url: string, global: string): Promise<any> {
  const key = url;
  if (!loaded.has(key)) {
    loaded.set(
      key,
      new Promise((ok, fail) => {
        const w = window as any;
        if (w[global]) return ok(w[global]);
        const s = document.createElement("script");
        s.src = url;
        s.integrity = SEAL[global] ?? "";
        s.crossOrigin = "anonymous";
        s.async = true;
        s.onload = () => (w[global] ? ok(w[global]) : fail(new Error(`${global} missing`)));
        s.onerror = () => {
          loaded.delete(key);
          fail(new Error(`Could not load ${url}`));
        };
        document.head.appendChild(s);
      }),
    );
  }
  return loaded.get(key)!;
}

export const loadPdfLib = () => script(`${CDN}/pdf-lib@1.17.1/dist/pdf-lib.min.js`, "PDFLib");
export const loadJSZip = () => script(`${CDN}/jszip@3.10.1/dist/jszip.min.js`, "JSZip");
export const loadQR = () => script(`${CDN}/qrcode-generator@1.4.4/qrcode.js`, "qrcode");
export async function loadPdfJs() {
  const lib = await script(`${CDN}/pdfjs-dist@3.11.174/build/pdf.min.js`, "pdfjsLib");
  lib.GlobalWorkerOptions.workerSrc = `${CDN}/pdfjs-dist@3.11.174/build/pdf.worker.min.js`;
  return lib;
}
/** An ES module from the CDN, imported natively (kept out of the bundler) */
export function esm(url: string): Promise<any> {
  if (!loaded.has(url)) loaded.set(url, import(/* webpackIgnore: true */ url));
  return loaded.get(url)!;
}
export const loadTransformers = () => esm(`${CDN}/@huggingface/transformers@3.5.1/+esm`);

export function download(data: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(data);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

export const baseName = (f: File) => f.name.replace(/\.[^.]+$/, "");

export function pdfBlob(bytes: Uint8Array) {
  return new Blob([bytes as BlobPart], { type: "application/pdf" });
}

/** Renders every page of a PDF to small thumbnails (data URLs) */
export async function pdfThumbs(file: File, width = 160, onPage?: (i: number, url: string) => void) {
  const pdfjs = await loadPdfJs();
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const urls: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const vp0 = page.getViewport({ scale: 1 });
    const vp = page.getViewport({ scale: width / vp0.width });
    const c = document.createElement("canvas");
    c.width = Math.ceil(vp.width);
    c.height = Math.ceil(vp.height);
    await page.render({ canvasContext: c.getContext("2d")!, viewport: vp }).promise;
    const url = c.toDataURL("image/jpeg", 0.7);
    urls.push(url);
    onPage?.(i - 1, url);
  }
  doc.destroy();
  return urls;
}

/** Parses "1-3, 5, 8-" into zero-based page indexes (in order, without repeats) */
export function parseRanges(text: string, count: number): number[] {
  const out: number[] = [];
  for (const part of text.split(",")) {
    const m = part.trim().match(/^(\d*)\s*-\s*(\d*)$|^(\d+)$/);
    if (!m) continue;
    let a: number, b: number;
    if (m[3]) a = b = +m[3];
    else {
      a = m[1] ? +m[1] : 1;
      b = m[2] ? +m[2] : count;
    }
    for (let p = Math.max(1, a); p <= Math.min(count, b); p++) if (!out.includes(p - 1)) out.push(p - 1);
  }
  return out;
}

export const friendlyError = (e: unknown) =>
  String((e as Error)?.message ?? e).includes("encrypt")
    ? "This PDF is password-protected. Please unlock it first."
    : "Something went wrong with this file. Please check it's a valid file and try again.";
