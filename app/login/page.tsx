import { LoginForm } from "@/components/login-form";
export const metadata = { title: "로그인" };
export default function Page() {
  return <div className="tone-sky wrap flex min-h-svh items-end pb-16 pt-24"><LoginForm /></div>;
}
