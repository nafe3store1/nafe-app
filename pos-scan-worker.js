/* One frame at a time, away from the checkout UI thread. */
let detector, reader;
const formats = ['ean_13','ean_8','upc_a','upc_e','code_128','code_39','qr_code','itf','data_matrix'];
const ready = (async () => {
  try {
    const supported = (await self.BarcodeDetector.getSupportedFormats()).filter(x => formats.includes(x));
    if (supported.length) detector = new self.BarcodeDetector({ formats:supported });
  } catch (_) {}
})();
function decodeZX(img) {
  if (!reader) {
    importScripts('zxing.min.js');
    const Z = self.ZXing, hints = new Map();
    hints.set(Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.EAN_13,Z.BarcodeFormat.EAN_8,Z.BarcodeFormat.UPC_A,Z.BarcodeFormat.UPC_E,Z.BarcodeFormat.CODE_128,Z.BarcodeFormat.CODE_39,Z.BarcodeFormat.QR_CODE,Z.BarcodeFormat.ITF,Z.BarcodeFormat.DATA_MATRIX]);
    reader = new Z.MultiFormatReader(); reader.setHints(hints);
  }
  const { width:w, height:h } = img, canvas = new OffscreenCanvas(w, h), ctx = canvas.getContext('2d', { willReadFrequently:true });
  ctx.drawImage(img, 0, 0);
  const rgba = ctx.getImageData(0, 0, w, h).data, gray = new Uint8ClampedArray(w*h);
  for (let j = 0, i = 0; j < gray.length; j++, i += 4) gray[j] = (rgba[i] + 2*rgba[i+1] + rgba[i+2]) >> 2;
  const Z = self.ZXing, lum = new Z.RGBLuminanceSource(gray, w, h);
  try { return reader.decodeWithState(new Z.BinaryBitmap(new Z.HybridBinarizer(lum))).getText(); } catch (_) { return ''; }
}
self.onmessage = async e => {
  const { img } = e.data;
  await ready;
  try {
    let code = '';
    if (detector) { try { code = (await detector.detect(img))[0]?.rawValue || ''; } catch (_) {} }
    if (!code) code = decodeZX(img);
    self.postMessage({ code });
  } catch (_) { self.postMessage({ error:true }); }
  finally { img.close(); }
};
