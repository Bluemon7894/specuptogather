// PDF의 한글 글자표와 스캔 이미지 해석기를 사이트에서 내려받을 수 있는 곳에 복사한다. 빌드와 개발 서버를 켤 때 저절로 돈다.
import { copyFileSync, mkdirSync, readdirSync } from "node:fs";
// 폴더째 복사하는 cpSync는 윈도우에서 경로에 한글이 있으면 Node가 멈춰서, 파일을 하나씩 옮긴다.
const copy = (dir, want = /./) => {
  mkdirSync(`public/pdfjs/${dir}`, { recursive: true });
  for (const f of readdirSync(`node_modules/pdfjs-dist/${dir}`)) if (want.test(f)) copyFileSync(`node_modules/pdfjs-dist/${dir}/${f}`, `public/pdfjs/${dir}/${f}`);
};
copy("cmaps", /^(Adobe-Korea1|KSC|UniKS)/);
copy("wasm");
copy("standard_fonts");
