import { useEffect, useState, useRef, RefObject } from "react";
type Size = { widths?: number[]; heights?: Record<number, number> };
type Sizes = Record<string, Size>;
type Selection = {
  table: HTMLTableElement;
  id: string;
  row: number;
  col: number;
};
function columns(table: HTMLTableElement) {
  const used: number[] = [];
  for (const [i, row] of Array.from(table.rows).entries()) {
    let j = 0;
    for (const cell of Array.from(row.cells)) {
      while (used[j] > i) j++;
      cell.dataset.col = String(j);
      for (let k = 0; k < cell.colSpan; k++) used[j++] = i + cell.rowSpan;
    }
  }
  return used.length;
}
function widths(t: HTMLTableElement) {
  const n = columns(t),
    w = t.getBoundingClientRect().width;
  const a = Array(n).fill(100 / n);
  for (const c of Array.from(t.querySelectorAll<HTMLTableCellElement>("td,th")))
    if (c.colSpan === 1)
      a[Number(c.dataset.col)] = (100 * c.getBoundingClientRect().width) / w;
  const sum = a.reduce((s, v) => s + v, 0);
  return a.map((x) => (100 * x) / sum);
}
function apply(t: HTMLTableElement, s?: Size) {
  t.querySelector("colgroup[data-adjust]")?.remove();
  if (s?.widths?.length === columns(t)) {
    const group = document.createElement("colgroup");
    group.dataset.adjust = "true";
    for (const w of s.widths) {
      const col = document.createElement("col");
      col.style.width = w + "%";
      group.append(col);
    }
    t.prepend(group);
  }
  Array.from(t.rows).forEach((r, i) => {
    const mm = s?.heights?.[i];
    r.style.height = mm ? mm + "mm" : "";
    for (const c of Array.from(r.cells)) c.style.height = mm ? "auto" : "";
  });
}
export function Dimensions({
  pages,
  school,
  version,
}: {
  pages: RefObject<HTMLDivElement | null>;
  school: string;
  version: string;
}) {
  const key = "auto:layout:v1:" + school;
  const [sizes, set] = useState<Sizes>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) || "{}") || {};
    } catch {
      return {};
    }
  });
  const [active, toggle] = useState(false),
    [selected, select] = useState<Selection>(),
    [note, say] = useState("");
  const selection = useRef<HTMLTableCellElement | null>(null);
  useEffect(() => {
    const root = pages.current!;
    select(undefined);
    selection.current = null;
    say("");
    function choose(e: MouseEvent) {
      const cell = (e.target as Element).closest<HTMLTableCellElement>("td,th");
      if (!active || !cell) return;
      const table = cell.closest("table")!;
      e.preventDefault();
      e.stopPropagation();
      selection.current?.classList.remove("chosenCell");
      selection.current = cell;
      cell.classList.add("chosenCell");
      select({
        table,
        id: table.dataset.grid!,
        col: Number(cell.dataset.col),
        row: (cell.parentElement as HTMLTableRowElement).rowIndex,
      });
      say("");
    }
    root.addEventListener("click", choose, true);
    return () => {
      root.removeEventListener("click", choose, true);
      selection.current?.classList.remove("chosenCell");
    };
  }, [version, active, pages]);
  useEffect(() => {
    for (const t of Array.from(
      pages.current!.querySelectorAll<HTMLTableElement>("table"),
    )) {
      const id = t.dataset.grid!;
      apply(t, sizes[id]);
    }
  }, [version, sizes, pages]);
  function update(patch: Size) {
    if (!selected) return;
    set({ ...sizes, [selected.id]: { ...sizes[selected.id], ...patch } });
    say("Verifică pagina și salvează formatul.");
  }
  const current = selected?.table;
  const values = current ? sizes[selected!.id]?.widths || widths(current) : [];
  function stretch(change: number) {
    if (!selected) return;
    const i = selected.col,
      j = i === values.length - 1 ? i - 1 : i + 1;
    const next = values.slice();
    if (next[i] + change < 3 || next[j] - change < 3) {
      say("Coloana vecină este prea îngustă.");
      return;
    }
    next[i] += change;
    next[j] -= change;
    update({ widths: next });
  }
  function taller(change: number) {
    if (!selected) return;
    const row = selected.table.rows[selected.row];
    const old = sizes[selected.id]?.heights || {};
    const h =
      old[selected.row] ?? (row.getBoundingClientRect().height * 25.4) / 96;
    update({
      heights: {
        ...old,
        [selected.row]: Math.max(2, Math.min(50, h + change)),
      },
    });
  }
  return (
    <div className="ops adjustments">
      <button aria-pressed={active} onClick={() => toggle(!active)}>
        {active ? "Închide reglajele" : "Ajustează tabelul"}
      </button>
      {active && (
        <>
          {!selected ? (
            <small>Apasă o celulă din tabel.</small>
          ) : (
            <>
              <b>
                Rând {selected.row + 1} · Coloană {selected.col + 1}
              </b>
              <button onClick={() => stretch(-1)}>Mai îngustă</button>
              <button onClick={() => stretch(1)}>Mai lată</button>
              <button onClick={() => taller(-1)}>Rând −</button>
              <button onClick={() => taller(1)}>Rând +</button>
              <button
                onClick={() => {
                  set({ ...sizes, [selected.id]: {} });
                  say("Format inițial. Salvează pentru a-l păstra.");
                }}
              >
                Resetează tabelul
              </button>
            </>
          )}
          <button
            onClick={() => {
              if (
                Array.from(
                  pages.current!.querySelectorAll<HTMLElement>(
                    ".leaf,.official",
                  ),
                ).some(
                  (e) =>
                    e.scrollHeight > e.clientHeight + 3 ||
                    e.scrollWidth > e.clientWidth + 3,
                )
              ) {
                say("Tabelul depășește pagina. Micșorează rândurile.");
                return;
              }
              try {
                localStorage.setItem(key, JSON.stringify(sizes));
                say("Format salvat pentru această școală în browser.");
              } catch {
                say("Salvarea locală nu este disponibilă.");
              }
            }}
          >
            Salvează formatul
          </button>
          <small role="status">{note}</small>
        </>
      )}
    </div>
  );
}
