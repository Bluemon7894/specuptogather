import Link from "next/link";
export default function NotFound() {
  return <div className="px-5 py-28 text-center"><h1 className="text-2xl font-bold">찾는 공고나 페이지가 없어요</h1><p className="mt-2 text-soft">마감되어 내려간 공고일 수 있어요.</p><Link href="/jobs" className="btn mt-6">채용 공고 보기</Link></div>;
}
