import { LoginGate } from "@/components/auth";
import { ProfileForm } from "@/components/profile-form";
export const metadata = { title: "내 스펙" };
export default function Page() {
  return <div className="mx-auto max-w-3xl px-5 py-10"><LoginGate title="내 스펙을 등록해 보세요"><ProfileForm /></LoginGate></div>;
}
