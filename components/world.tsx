"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { World } from "@/lib/world";
import { useMotionOn } from "@/lib/motion-pref";

export function WorldCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);
  const world = useRef<World | null>(null);
  const [ready, setReady] = useState(false);
  const path = usePathname();
  const on = useMotionOn();
  const calm = path !== "/";
  const latest = useRef({ calm, on });
  latest.current = { calm, on };

  useEffect(() => {
    let alive = true;
    const root = document.documentElement;
    const resize = () => world.current?.resize();
    import("@/lib/world").then(({ createWorld }) => (alive ? createWorld(ref.current!, innerWidth < 768) : null)).then((w) => {
      if (!w) return;
      if (!alive) return w.dispose();
      world.current = w;
      w.resize(); w.setCalm(latest.current.calm); w.jump();
      if (latest.current.on) w.play(); else w.still();
      window.addEventListener("resize", resize);
      setReady(true);
    }).catch((e) => {
      // WebGL을 쓸 수 없는 기기에서는 밝은 단색 배경으로 읽을 수 있게 한다.
      console.warn("3D background unavailable", e);
      root.dataset.world = "off"; root.dataset.tone = "light";
    });
    return () => { alive = false; window.removeEventListener("resize", resize); world.current?.dispose(); world.current = null; };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.motion = on ? "on" : "off";
    if (!on) document.documentElement.dataset.tone = "light";
    if (on) world.current?.play(); else world.current?.still();
  }, [on]);
  useEffect(() => { world.current?.setCalm(calm); world.current?.gust(); }, [path, calm]);

  return <canvas ref={ref} aria-hidden className={`no-print pointer-events-none fixed inset-0 -z-10 h-full w-full transition-opacity duration-1000 ${ready ? "opacity-100" : "opacity-0"}`} />;
}
