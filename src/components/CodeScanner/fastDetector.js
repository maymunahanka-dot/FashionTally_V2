/**
 * Makes camera scanning fast on every browser.
 *
 * Chrome on Android and Safari 17+ have a built-in BarcodeDetector (very fast).
 * Chrome/Edge on Windows and Firefox don't, so html5-qrcode falls back to a slow
 * JavaScript reader. Here we add a WebAssembly reader (ZXing-C++) under the same
 * BarcodeDetector name, so html5-qrcode uses it instead.
 * The .wasm file is served from this app (no outside CDN).
 */
import wasmUrl from "zxing-wasm/reader/zxing_reader.wasm?url";

let ready = null;

export function ensureFastDetector() {
  if (ready) return ready;
  ready = (async () => {
    if (typeof window === "undefined" || "BarcodeDetector" in window) return "native";
    try {
      const { BarcodeDetector, prepareZXingModule } = await import("barcode-detector/ponyfill");
      await prepareZXingModule({
        overrides: {
          locateFile: (path, prefix) => (path.endsWith(".wasm") ? wasmUrl : prefix + path),
        },
        fireImmediately: true, // load the reader now, not on the first frame
      });
      if (!("BarcodeDetector" in window)) window.BarcodeDetector = BarcodeDetector;
      return "wasm";
    } catch (e) {
      console.warn("[scanner] fast reader not available, using the slower one", e);
      return "js";
    }
  })();
  return ready;
}
