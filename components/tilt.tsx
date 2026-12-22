"use client";
// 포인터를 따라 종이가 기울고 빛이 옮겨 간다. 마우스가 있을 때만 움직인다.
export function tilt(e: React.PointerEvent<HTMLElement>) {
  if (e.pointerType !== "mouse" || document.documentElement.dataset.motion === "off") return;
  const el = e.currentTarget, r = el.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height, max = Math.min(9, 2600 / r.width);
  el.style.setProperty("--rx", `${(0.5 - y) * max}deg`); el.style.setProperty("--ry", `${(x - 0.5) * max}deg`);
  el.style.setProperty("--mx", `${x * 100}%`); el.style.setProperty("--my", `${y * 100}%`);
}
export function untilt(e: React.PointerEvent<HTMLElement>) {
  e.currentTarget.style.setProperty("--rx", "0deg"); e.currentTarget.style.setProperty("--ry", "0deg");
}
export const tilting = { onPointerMove: tilt, onPointerLeave: untilt };

export function Reading({ children }: { children: React.ReactNode }) {
  return (
    <div role="status" className="text-center">
      <div className="reading" aria-hidden><div><i style={{ width: "60%" }} /><i /><i style={{ width: "85%" }} /><i /><i style={{ width: "72%" }} /><i style={{ width: "40%" }} /><b /></div></div>
      <p className="text-soft">{children}</p>
    </div>
  );
}
