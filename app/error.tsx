"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <div className="wrap flex min-h-svh flex-col items-start justify-center"><h1 className="display text-[clamp(2.4rem,6vw,5.6rem)]">화면을 불러오지 못했어요</h1><p className="mt-2 text-soft">채용 정보 서버가 잠시 느릴 수 있어요.</p><button className="btn mt-6" onClick={reset}>다시 시도하기</button></div>;
}
