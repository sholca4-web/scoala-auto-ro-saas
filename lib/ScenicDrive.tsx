import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";

// Contact point of the rear axle, projected width and elapsed seconds.
// A fixed roadside camera looks along the right lane toward the bend.
const route = [
  [0, 1376, 865, 533],
  [2, 1337, 807, 469],
  [4, 1294, 716, 370],
  [6, 1251, 607, 256],
  [8, 1222, 521, 165],
  [9.6, 1231, 467, 109],
  [11, 1284, 427, 74],
  [12, 1337, 399, 48],
  [12.6, 1330, 389, 39],
  [13.5, 1250, 369, 23],
  [14, 1230, 364, 14],
];
function pose(t: number) {
  const i = route.findIndex((k) => k[0] >= t);
  if (i <= 0) return route[i === 0 ? 0 : route.length - 1];
  const p = route[i - 1],
    q = route[i],
    before = route[Math.max(i - 2, 0)],
    after = route[Math.min(i + 1, route.length - 1)];
  const u = (t - p[0]) / (q[0] - p[0]);
  return p.map(
    (a, j) =>
      a +
      (q[j] - a) * u * u * (3 - 2 * u) +
      0.5 * u * (1 - u) * ((1 - u) * (q[j] - before[j]) - u * (after[j] - a)),
  );
}
export function ScenicDrive() {
  const car = useRef<HTMLDivElement>(null),
    clock = useRef(0);
  const [paused, set] = useState(false);
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => set(motion.matches);
    sync();
    motion.addEventListener("change", sync);
    return () => motion.removeEventListener("change", sync);
  }, []);
  useEffect(() => {
    const el = car.current!,
      wheels = el.querySelectorAll("i");
    let frame = 0,
      last = 0;
    function tick(now: number) {
      if (document.hidden) return;
      if (now - last >= 1000 / 45) {
        clock.current += Math.min(0.08, (now - last) / 1000);
        last = now;
        const t = clock.current % 15;
        const [, x, y, w] = pose(t);
        el.style.transform =
          "translate(" +
          ((x - 1376) / 533) * 100 +
          "%," +
          ((y - 865) / 355) * 100 +
          "%) scale(" +
          w / 533 +
          ")";
        el.style.opacity = String(
          Math.max(
            0,
            Math.min(
              1,
              (14 - t) * 2,
              t > 14 ? 0 : clock.current < 15 ? 1 : t / 1.2,
            ),
          ),
        );
        wheels.forEach(
          (wheel) =>
            (wheel.style.transform = "rotate(" + -clock.current * 530 + "deg)"),
        );
      }
      frame = requestAnimationFrame(tick);
    }
    function start() {
      cancelAnimationFrame(frame);
      last = performance.now();
      if (!paused && !document.hidden) frame = requestAnimationFrame(tick);
    }
    start();
    document.addEventListener("visibilitychange", start);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", start);
    };
  }, [paused]);
  return (
    <>
      <div aria-hidden="true" className={"lakeView" + (paused ? " still" : "")}>
        <div ref={car} className="axisCar">
          <img src="/apex/axis-car.webp" alt="" fetchPriority="high" />
          <span>
            <i />
          </span>
          <span>
            <i />
          </span>
        </div>
      </div>
      <button
        className="pauseRoad"
        type="button"
        onClick={() => set(!paused)}
        aria-label={paused ? "Pornește animația" : "Oprește animația"}
      >
        {paused ? <Play size={16} /> : <Pause size={16} />}
      </button>
    </>
  );
}
