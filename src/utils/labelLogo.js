/**
 * The brand logo for labels, as a data URL: labels are drawn on a canvas for the PDF and the
 * picture, so the logo has to be inside the page (a web link would block the download).
 */
const cache = new Map(); // link -> data URL, so reopening the popup is instant

/** Cloudinary can send a small PNG, so big or unusual logo files still print */
const smallPng = (url) => url.replace(/(res\.cloudinary\.com\/[^/]+\/image\/upload\/)/, "$1c_limit,w_400,h_400,f_png/");

const toDataUrl = (blob) =>
  new Promise((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done(reader.result);
    reader.onerror = () => fail(reader.error);
    reader.readAsDataURL(blob);
  });

async function makeDataUrl(logoUrl) {
  if (logoUrl.startsWith("data:image")) return logoUrl;
  // older accounts may have the picture itself saved instead of a link
  if (!/^https?:\/\//.test(logoUrl)) return `data:image/${logoUrl.startsWith("iVBOR") ? "png" : "jpeg"};base64,${logoUrl}`;
  const res = await fetch(smallPng(logoUrl), { signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`Logo: ${res.status}`);
  const blob = await res.blob();
  if (!blob.type.startsWith("image/")) throw new Error("The logo is not a picture");
  return toDataUrl(blob);
}

/** { url, data }: url "" = the business has no logo; data null = it could not be loaded. */
export async function loadBrandLogo(email) {
  let url = "";
  try {
    const res = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/brand-setting/get-by-email/${encodeURIComponent(email)}`, {
      signal: AbortSignal.timeout(10000),
    });
    const brand = await res.json();
    url = String(brand?.data?.logoUrl ?? "").trim();
    if (!url) return { url, data: null };
    if (!cache.has(url)) {
      const data = await makeDataUrl(url);
      const im = new Image();
      im.src = data;
      await im.decode(); // a broken picture must not stop the print
      cache.set(url, data);
    }
    return { url, data: cache.get(url) };
  } catch (e) {
    console.warn("Label logo failed:", e?.message ?? e);
    return { url: url || "unknown", data: null };
  }
}
