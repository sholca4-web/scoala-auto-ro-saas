import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";

export function InfinityRoad() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [paused, set] = useState(false);
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => set(motion.matches);
    sync();
    motion.addEventListener("change", sync);
    return () => motion.removeEventListener("change", sync);
  }, []);
  const clock = useRef(0);
  useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext("2d");
    if (!ctx) return;
    const c = ctx;
    const tau = Math.PI * 2,
      sin = Math.sin,
      cos = Math.cos;
    let seed = 71;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    // Sample the two tapered sides of the AutoPilot road mark and its centre dashes.
    const lights = Array.from({ length: 2200 }, (_, i) => {
      const f = random(),
        side = i % 2 ? 1 : -1;
      const dash = i % 14 === 0;
      return {
        x: dash
          ? (random() - 0.5) * (4 + 17 * f)
          : side * (10 + f * 97 + random() * (12 + 63 * f)),
        y: (dash ? Math.floor(f * 3) / 3 + 0.23 * random() : f) * 265 - 132,
        phase: random(),
        lane: random() * 40 - 20,
        r: 0.35 + random() * 1.25,
      };
    });
    const clamp = (n: number) => Math.max(0, Math.min(1, n));
    const smooth = (n: number) => 0.5 - 0.5 * cos(Math.PI * clamp(n));
    let id = 0,
      last = 0;
    function haze(x: number, y: number, r: number, color: string) {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color);
      g.addColorStop(1, "transparent");
      c.fillStyle = g;
      c.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    function draw() {
      const t = clock.current,
        cycle = t % 16;
      const morph = smooth((cycle - 6) / 2.5) - smooth((cycle - 11) / 2.5);
      c.clearRect(0, 0, canvas.width, canvas.height);
      c.save();
      c.scale(canvas.width / 1100, canvas.height / 740);
      c.translate(550, 370);
      haze(211, -80, 370, "#2361a44d");
      haze(-170, 80, 330, "#ff651526");
      c.globalCompositeOperation = "lighter";
      for (const l of lights) {
        c.fillStyle = l.phase > 0.8 ? "#ffaa6566" : "#98d4ff44";
        c.fillRect(
          l.x * 3.4,
          l.y * 2.7 + 7 * sin(t * 0.4 + l.phase * 10),
          l.r,
          l.r,
        );
      }
      c.globalCompositeOperation = "source-over";
      c.translate(0, 6 * sin(t * 0.55));
      // Project a banked figure eight. Paint the lower crossing first.
      function point(a: number, lane: number) {
        const depth = 1 + 0.14 * sin(2 * a);
        const x = 436 * sin(a) * depth,
          y = 166 * sin(2 * a) - 52 * cos(a) - 62 * sin(a);
        const dx = 436 * (cos(a) * depth + 0.28 * sin(a) * cos(2 * a)),
          dy = 332 * cos(2 * a) + 52 * sin(a) - 62 * cos(a);
        const scale = (lane * depth) / Math.hypot(dx, dy);
        return [x - dy * scale, y + dx * scale];
      }
      const fade = 1 - smooth(morph * 1.6);
      if (fade > 0) {
        for (const start of [Math.PI / 2, -Math.PI / 2]) {
          const path = (
            lane: number,
            width: number,
            color: string,
            offset = 0,
            dash: number[] = [],
            speed = 0,
            glow = 0,
          ) => {
            c.beginPath();
            for (let j = 0; j <= 260; j++) {
              const [x, y] = point(start + (j * Math.PI) / 260, lane);
              c.lineTo(x, y + offset);
            }
            c.strokeStyle = color;
            c.lineWidth = width;
            c.setLineDash(dash);
            c.lineDashOffset = -t * speed + (start > 0 ? 0 : 120);
            c.shadowBlur = (glow * canvas.width) / 1100;
            c.shadowColor = color;
            c.stroke();
            c.shadowBlur = 0;
          };
          c.globalAlpha = fade;
          if (start < 0) {
            c.save();
            c.beginPath();
            c.rect(-200, -240, 400, 480);
            c.clip();
            path(0, 88, "#020813", 25, [], 0, 25);
            c.restore();
          }
          path(0, 79, "#374457", 16);
          path(0, 79, "#08111e", 14);
          path(0, 79, "#556579", 4);
          path(0, 78, "#111d2c");
          path(0, 68, "#253142");
          path(0, 66, "#101a29");
          path(0, 1.3, "#a4b7ca", 0, [12, 12]);
          for (const side of [-1, 1]) {
            const warm = side === 1,
              col = warm ? "#ff520e" : "#468aff",
              white = warm ? "#ffdfa1" : "#d4f6ff";
            path(side * 37, 2, col, 0, [], 0, 9);
            path(side * 37, 0.9, white);
            path(side * 32, 1, "#e1e9ff88", 0, [3, 10]);
            c.globalCompositeOperation = "lighter";
            for (let j = 0; j < 3; j++) {
              const lane = side * (11 + j * 7),
                speed = side * (124 + j * 33),
                d = [100 + j * 50, 265 + j * 70];
              path(lane, 6, col + "55", 0, d, speed, 18);
              path(lane, 2, col, 0, d, speed, 7);
              path(lane, 0.95, white, 0, d, speed);
            }
            c.globalCompositeOperation = "source-over";
          }
        }
      }
      c.globalCompositeOperation = "lighter";
      c.globalAlpha = 1;
      haze(0, 0, 235, "#ff5b1522");
      for (const l of lights) {
        const a = tau * l.phase + t * 0.29;
        const [x, y] = point(a, l.lane);
        const m = smooth(morph * 1.45 - l.phase * 0.45);
        const swirl = sin(Math.PI * m) * 90;
        c.fillStyle = l.lane < 0 && m < 0.55 ? "#b0e5ff" : "#ff9342";
        c.globalAlpha = (0.16 + 0.78 * m) * (0.8 + 0.2 * sin(t * 3 + a));
        c.fillRect(
          x * (1 - m) + l.x * m + swirl * cos(a * 3),
          y * (1 - m) + l.y * m + swirl * sin(a * 3),
          l.r + 1,
          l.r + 1,
        );
      }
      c.globalAlpha = smooth((morph - 0.72) / 0.28);
      c.scale(10.6, 10.6);
      c.translate(-24, -23.5);
      const logo = new Path2D(
        "M7 36 21 11h3l-7 25zm34 0L27 11h-2l6 25zM23 27h2l1 9h-4zm1-10h1v6h-2z",
      );
      const gradient = c.createLinearGradient(0, 11, 0, 36);
      gradient.addColorStop(0, "#ffe7be");
      gradient.addColorStop(1, "#ff5100");
      c.shadowColor = "#ff5400";
      c.shadowBlur = 26;
      c.fillStyle = gradient;
      c.fill(logo);
      c.restore();
    }
    function animate(now: number) {
      if (document.hidden) return;
      if (now - last >= 1000 / 40) {
        clock.current += Math.min(0.15, (now - last) / 1000);
        last = now;
        draw();
      }
      id = requestAnimationFrame(animate);
    }
    function restart() {
      cancelAnimationFrame(id);
      last = performance.now();
      if (!paused && !document.hidden) id = requestAnimationFrame(animate);
    }
    const observer = new ResizeObserver(() => {
      canvas.width = Math.min(
        2200,
        Math.round(canvas.clientWidth * devicePixelRatio),
      );
      canvas.height = Math.round((canvas.width * 740) / 1100);
      draw();
    });
    observer.observe(canvas);
    restart();
    document.addEventListener("visibilitychange", restart);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(id);
      document.removeEventListener("visibilitychange", restart);
    };
  }, [paused]);
  return (
    <>
      <canvas aria-hidden="true" ref={ref} className="infinityRoad" />
      <button
        className="pauseRoad"
        type="button"
        aria-label={paused ? "Pornește animația" : "Oprește animația"}
        onClick={() => set(!paused)}
      >
        {paused ? <Play size={16} /> : <Pause size={16} />}
      </button>
    </>
  );
}
