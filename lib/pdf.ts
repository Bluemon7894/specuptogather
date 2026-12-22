import type { PdfItem } from "./record";

/* PDF를 기기 안에서 연다. 파일은 서버로 가지 않는다. */
type Doc = import("pdfjs-dist").PDFDocumentProxy;

export async function openPdf(file: File): Promise<Doc> {
  if (file.size > 40_000_000) throw new Error("파일이 너무 커요. 40MB보다 작은 PDF로 올려 주세요.");
  const data = new Uint8Array(await file.arrayBuffer());
  if (!String.fromCharCode(...data.subarray(0, 1024)).includes("%PDF")) throw new Error("PDF 파일만 읽을 수 있어요.");
  const pdf = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdf.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
  try {
    return await pdf.getDocument({ data, cMapUrl: "/pdfjs/cmaps/", cMapPacked: true, wasmUrl: "/pdfjs/wasm/", standardFontDataUrl: "/pdfjs/standard_fonts/" }).promise;
  } catch (e) {
    throw new Error((e as Error)?.name === "PasswordException" ? "암호가 걸린 PDF예요. 암호 없이 다시 저장한 파일을 올려 주세요." : "열 수 없는 PDF예요. 파일이 깨지지 않았는지 확인해 주세요.");
  }
}

export async function pdfText(doc: Doc, tick: (page: number) => void): Promise<PdfItem[][]> {
  const pages: PdfItem[][] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    tick(n);
    const page = await doc.getPage(n);
    pages.push((await page.getTextContent()).items.filter((i): i is typeof i & PdfItem => "str" in i));
    page.cleanup();
  }
  return pages;
}

export const SCAN_PAGES = 20;
// 스캔한 쪽을 흑백 사진으로 바꾼다. 한 번에 보낼 수 있는 크기에 맞을 때까지 조금씩 줄인다.
export async function pdfPhotos(doc: Doc, tick: (page: number) => void): Promise<string[]> {
  const total = Math.min(doc.numPages, SCAN_PAGES), room = 4_000_000 / total, out: string[] = [];
  const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw new Error("이 브라우저에서는 스캔한 PDF를 읽을 수 없어요.");
  for (let n = 1; n <= total; n++) {
    tick(n);
    const page = await doc.getPage(n), wide = page.getViewport({ scale: 1 }).width;
    let photo = "";
    for (const [width, quality] of [[1600, 0.7], [1400, 0.55], [1200, 0.45], [1000, 0.4], [800, 0.3]]) {
      const viewport = page.getViewport({ scale: width / wide });
      canvas.width = viewport.width; canvas.height = viewport.height;
      // 화면용으로 그리면 다른 탭을 보는 동안 멈춘다. 인쇄용으로 그리면 뒤에서도 계속된다.
      await page.render({ canvas, canvasContext: ctx, viewport, intent: "print" }).promise;
      const px = ctx.getImageData(0, 0, canvas.width, canvas.height), d = px.data;
      for (let i = 0; i < d.length; i += 4) d[i] = d[i + 1] = d[i + 2] = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
      ctx.putImageData(px, 0, 0);
      photo = canvas.toDataURL("image/jpeg", quality).split(",")[1];
      if (photo.length <= room) break;
    }
    if (photo.length > room) throw new Error("파일이 너무 커서 한 번에 읽을 수 없어요. 쪽을 나눠서 올려 주세요.");
    out.push(photo);
    page.cleanup();
  }
  canvas.width = canvas.height = 0;
  return out;
}
