import { LoginForm } from "@/components/login-form";
export const metadata = { title: "로그인" };
export default function Page() {
  return <div className="px-5 py-14 lg:py-24"><LoginForm /></div>;
}
