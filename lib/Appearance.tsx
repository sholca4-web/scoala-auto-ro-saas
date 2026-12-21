import { Children, useEffect, useState, type ReactNode } from "react";

export function useDaylight() {
  const [phase, set] = useState("day");
  useEffect(() => {
    const tick = () => {
      const h = new Date().getHours();
      set(
        h < 6 || h >= 22
          ? "night"
          : h < 10
            ? "morning"
            : h < 18
              ? "day"
              : "sunset",
      );
    };
    tick();
    const id = setInterval(tick, 60000);
    return () => clearInterval(id);
  }, []);
  return phase;
}
export function palette(hex: string) {
  if (!/^#[a-f0-9]{6}$/i.test(hex)) return;
  const [r, g, b] = hex
    .slice(1)
    .match(/../g)!
    .map((x) => {
      const c = parseInt(x, 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
  return {
    "--school": hex,
    "--schoolText":
      0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? "#000" : "#fff",
  } as React.CSSProperties;
}
const labels = ["Indicatori", "Ședința următoare", "Program și situație"];
const initial = [0, 1, 2];
export function Board({
  storage,
  children,
}: {
  storage: string;
  children: ReactNode;
}) {
  const [order, set] = useState(() => {
    try {
      const a = JSON.parse(localStorage.getItem(storage) || "null");
      if (
        Array.isArray(a) &&
        a.length === 3 &&
        initial.every((n) => a.includes(n))
      )
        return a as number[];
    } catch {}
    return initial;
  });
  const [error, warn] = useState(false);
  const blocks = Children.toArray(children);
  function apply(next: number[]) {
    set(next);
    try {
      localStorage.setItem(storage, JSON.stringify(next));
      warn(false);
    } catch {
      warn(true);
    }
  }
  function move(i: number, j: number) {
    if (i < 0 || j < 0 || i >= order.length || j >= order.length) return;
    const next = [...order];
    next.splice(j, 0, next.splice(i, 1)[0]);
    apply(next);
  }
  return (
    <>
      <details className="layoutEdit">
        <summary>Personalizează panoul</summary>
        <p>
          Trage secțiunile în ordinea dorită sau folosește săgețile. Ordinea se
          păstrează în acest browser.
        </p>
        {order.map((n, i) => (
          <div
            key={n}
            draggable
            onDragStart={(e) =>
              e.dataTransfer.setData("application/x-board", String(n))
            }
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const data = e.dataTransfer.getData("application/x-board");
              if (data) move(order.indexOf(Number(data)), i);
            }}
          >
            <span>⠿　{labels[n]}</span>
            <button
              disabled={!i}
              aria-label={"Mută sus " + labels[n]}
              onClick={() => move(i, i - 1)}
            >
              ↑
            </button>
            <button
              disabled={i === 2}
              aria-label={"Mută jos " + labels[n]}
              onClick={() => move(i, i + 1)}
            >
              ↓
            </button>
          </div>
        ))}
        <button onClick={() => apply(initial)}>Restabilește ordinea</button>
        {error && <p role="alert">Ordinea nu poate fi salvată în browser.</p>}
      </details>
      {order.map((n) => blocks[n])}
    </>
  );
}
