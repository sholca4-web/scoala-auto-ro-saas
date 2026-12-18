import { useEffect, useRef, useState } from "react";
import {
  Search,
  Users,
  CarFront,
  ArrowUpRight,
  LayoutGrid,
  X,
} from "lucide-react";
import { Data } from "./data";
import { full } from "./students";
export const clean = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
export function Finder({
  d,
  pages,
  sections,
  choose,
  close,
}: {
  d: Data;
  pages: number[];
  sections: string[];
  choose: (n: number, q: string) => void;
  close: () => void;
}) {
  const [term, type] = useState(""),
    [cursor, move] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const items = [
    ...pages.map((n) => ({
      label: sections[n],
      info: "Pagină",
      icon: LayoutGrid,
      n,
      q: "",
    })),
    ...d.students
      .filter((s) => !s.archived)
      .map((s) => ({
        label: full(s),
        info: "Elev · " + s.registration,
        icon: Users,
        n: 1,
        q: s.registration,
      })),
    ...d.vehicles.map((v) => ({
      label: v.plate,
      info: "Vehicul · " + v.category,
      icon: CarFront,
      n: 4,
      q: v.plate,
    })),
  ]
    .filter(
      (r) =>
        pages.includes(r.n) &&
        clean(r.label + " " + r.info).includes(clean(term)),
    )
    .slice(0, 30);
  useEffect(() => {
    list.current?.children[cursor]?.scrollIntoView({ block: "nearest" });
  }, [cursor]);
  return (
    <div
      className="shade"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <section className="finder" role="dialog" aria-label="Căutare rapidă">
        <header>
          <Search />
          <input
            autoFocus
            aria-label="Caută"
            placeholder="Caută o pagină, un elev sau o mașină"
            value={term}
            onChange={(e) => {
              type(e.target.value);
              move(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") close();
              if (!items.length) return;
              if (["ArrowUp", "ArrowDown"].includes(e.key)) {
                e.preventDefault();
                move(
                  (cursor + (e.key === "ArrowDown" ? 1 : -1) + items.length) %
                    items.length,
                );
              }
              if (e.key === "Enter") choose(items[cursor].n, items[cursor].q);
            }}
          />
          <button onClick={close} aria-label="Închide">
            <X />
          </button>
        </header>
        <div ref={list}>
          {items.map(({ label, info, icon: Icon, n, q }, i) => (
            <button
              className={cursor === i ? "chosen" : ""}
              key={i}
              onClick={() => choose(n, q)}
            >
              <Icon />
              <div className="grow">
                {label}
                <small>{info}</small>
              </div>
              <ArrowUpRight />
            </button>
          ))}
        </div>
        {!items.length && <p>Nu am găsit rezultate în școala curentă.</p>}
      </section>
    </div>
  );
}
