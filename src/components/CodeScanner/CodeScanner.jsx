import { useEffect, useId, useRef, useState } from "react";
import { Html5Qrcode, Html5QrcodeSupportedFormats as F } from "html5-qrcode";
import { Camera, CameraOff, ImageUp, ScanLine } from "lucide-react";
import { tl } from "../../i18n";
import { ensureFastDetector } from "./fastDetector";
import "./CodeScanner.css";

// Only the kinds of codes clothes tags use: fewer kinds = faster reading
const FORMATS = [F.QR_CODE, F.CODE_128, F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E];
const CAMERA_PREF = "ft_scan_camera_on"; // remember if the camera was left on
const rememberCamera = (on) => {
  try {
    if (on) localStorage.setItem(CAMERA_PREF, "1");
    else localStorage.setItem(CAMERA_PREF, "0");
  } catch {
    /* storage blocked */
  }
};

/**
 * Reads a QR code or barcode three ways:
 *  1. the camera (laptop or phone browser)
 *  2. a USB / Bluetooth barcode scanner (it types the code + Enter into the box)
 *  3. a photo of the code
 * Calls onCode(text) once per scan.
 */
export default function CodeScanner({ onCode, autoStartCamera = false, compact = false }) {
  const regionId = `ftscan-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const scanner = useRef(null);
  const busy = useRef(false); // start/stop in progress
  const lastHit = useRef({ text: "", at: 0 });
  const onCodeRef = useRef(onCode);
  useEffect(() => {
    onCodeRef.current = onCode;
  }, [onCode]);

  const [cameraOn, setCameraOn] = useState(false);
  const [error, setError] = useState("");
  const [typed, setTyped] = useState("");
  const inputRef = useRef(null);
  const fileRef = useRef(null);

  const emit = (text) => {
    const code = String(text || "").trim();
    if (!code) return;
    const now = Date.now();
    // the camera sees the same code many times a second: only report it once
    if (lastHit.current.text === code && now - lastHit.current.at < 1500) return;
    lastHit.current = { text: code, at: now };
    if (navigator.vibrate) navigator.vibrate(60);
    onCodeRef.current?.(code);
  };

  const getScanner = () => {
    if (!scanner.current) {
      scanner.current = new Html5Qrcode(regionId, {
        formatsToSupport: FORMATS,
        verbose: false,
        experimentalFeatures: { useBarCodeDetectorIfSupported: true },
      });
    }
    return scanner.current;
  };

  const startCamera = async () => {
    if (busy.current || cameraOn) return;
    busy.current = true;
    setError("");
    try {
      await ensureFastDetector(); // must be ready before the scanner is made
      await getScanner().start(
        { facingMode: "environment" },
        {
          fps: 25, // try more frames per second
          disableFlip: true, // don't also try a mirrored picture (labels are never mirrored)
          // sharper picture reads small barcodes faster; keep autofocus on
          videoConstraints: {
            facingMode: "environment",
            width: { ideal: 1280 },
            height: { ideal: 720 },
            advanced: [{ focusMode: "continuous" }],
          },
          qrbox: (w, h) => {
            const size = Math.floor(Math.min(w, h) * 0.85);
            return { width: Math.min(w - 10, Math.floor(size * 1.5)), height: Math.max(90, Math.floor(size * 0.8)) };
          },
        },
        (text) => emit(text),
        () => {}
      );
      setCameraOn(true);
      rememberCamera(true);
    } catch (e) {
      const msg = String(e?.message || e || "");
      setError(
        /permission|notallowed/i.test(msg)
          ? tl("Camera access was blocked. Allow the camera in your browser settings, or use a scanner or photo below.")
          : /notfound|no camera|requested device/i.test(msg)
            ? tl("No camera found. Use a barcode scanner, type the code, or upload a photo.")
            : tl("Could not start the camera.")
      );
    } finally {
      busy.current = false;
    }
  };

  const stopCamera = async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      if (scanner.current?.isScanning) await scanner.current.stop();
      scanner.current?.clear();
    } catch {
      /* already stopped */
    } finally {
      setCameraOn(false);
      busy.current = false;
    }
  };
  const stopCameraByUser = () => {
    rememberCamera(false);
    stopCamera();
  };

  useEffect(() => {
    ensureFastDetector(); // start loading the fast reader at once
    let remembered = false;
    try {
      remembered = localStorage.getItem(CAMERA_PREF) === "1";
    } catch {
      /* storage blocked */
    }
    const startTimer = autoStartCamera || remembered ? setTimeout(startCamera, 0) : null;
    if (!startTimer) inputRef.current?.focus();
    return () => {
      if (startTimer) clearTimeout(startTimer);
      const s = scanner.current;
      scanner.current = null;
      if (s?.isScanning) s.stop().then(() => s.clear()).catch(() => {});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fromPhoto = async (file) => {
    if (!file) return;
    setError("");
    const wasOn = cameraOn;
    if (wasOn) await stopCamera();
    try {
      await ensureFastDetector();
      const text = await getScanner().scanFile(file, false);
      lastHit.current = { text: "", at: 0 };
      emit(text);
    } catch {
      setError(tl("No code found in that photo. Try a sharper, closer photo."));
    } finally {
      try { scanner.current?.clear(); } catch { /* ignore */ }
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const submitTyped = (e) => {
    e.preventDefault();
    lastHit.current = { text: "", at: 0 }; // typing the same code again is on purpose
    emit(typed);
    setTyped("");
  };

  return (
    <div className={`ftscan ${compact ? "ftscan--compact" : ""}`}>
      <div className={`ftscan-camera ${cameraOn ? "on" : ""}`}>
        <div id={regionId} className="ftscan-region" />
        {!cameraOn && (
          <div className="ftscan-placeholder">
            <ScanLine size={compact ? 28 : 40} />
            <p>{tl("Point the camera at a QR code or barcode")}</p>
          </div>
        )}
      </div>

      <div className="ftscan-actions">
        {cameraOn ? (
          <button type="button" className="ftscan-btn" onClick={stopCameraByUser}>
            <CameraOff size={16} /> {tl("Stop camera")}
          </button>
        ) : (
          <button type="button" className="ftscan-btn primary" onClick={startCamera}>
            <Camera size={16} /> {tl("Start camera")}
          </button>
        )}
        <button type="button" className="ftscan-btn" onClick={() => fileRef.current?.click()}>
          <ImageUp size={16} /> {tl("Scan from photo")}
        </button>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => fromPhoto(e.target.files?.[0])} />
      </div>

      <form className="ftscan-type" onSubmit={submitTyped}>
        <input
          ref={inputRef}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder={tl("Barcode scanner or type the code, then Enter")}
          autoComplete="off"
          spellCheck={false}
        />
        <button type="submit" className="ftscan-btn" disabled={!typed.trim()}>
          {tl("Find")}
        </button>
      </form>

      {error && <div className="ftscan-error">{error}</div>}
    </div>
  );
}
