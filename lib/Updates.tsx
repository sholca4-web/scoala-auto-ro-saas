import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
export function Updates({
  blocked,
  pending = 0,
  refresh,
}: {
  blocked?: boolean;
  pending?: number;
  refresh?: () => Promise<void>;
}) {
  const [ready, set] = useState(false),
    [busy, wait] = useState(false),
    [note, msg] = useState("");
  async function check() {
    if (!navigator.onLine) throw Error();
    const res = await fetch("/version.json", {
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw Error();
    const id = (await res.json()).id;
    const changed = !!id && id !== (window as any).__NEXT_DATA__?.buildId;
    set(changed);
    if (changed && "serviceWorker" in navigator)
      navigator.serviceWorker
        .getRegistration()
        .then((r) => r?.update())
        .catch(() => {});
    return changed;
  }
  useEffect(() => {
    const run = () => {
      if (!document.hidden) check().catch(() => {});
    };
    run();
    window.addEventListener("focus", run);
    window.addEventListener("online", run);
    const t = setInterval(run, 300000);
    return () => {
      clearInterval(t);
      window.removeEventListener("focus", run);
      window.removeEventListener("online", run);
    };
  }, []);
  useEffect(() => {
    if (note) {
      const t = setTimeout(() => msg(""), 5500);
      return () => clearTimeout(t);
    }
  }, [note]);
  const title = ready ? "Versiune nouă · Actualizează" : "Actualizează";
  return (
    <div className="updates">
      <button
        type="button"
        className={ready ? "available" : ""}
        title={title}
        aria-label={title}
        disabled={busy}
        onClick={async () => {
          if (blocked) {
            msg("Salvează și închide formularul înainte de actualizare.");
            return;
          }
          wait(true);
          try {
            if (!navigator.onLine) {
              msg("Reconectează-te la internet.");
              return;
            }
            if (pending) {
              await refresh?.();
              msg("Verifică sincronizarea și apasă din nou.");
              return;
            }
            if (await check()) {
              if (
                !confirm(
                  "Versiune nouă disponibilă. Ai salvat tot și vrei să reîncarci aplicația?",
                )
              )
                return;
              const r =
                "serviceWorker" in navigator
                  ? await navigator.serviceWorker.getRegistration()
                  : undefined;
              r?.waiting?.postMessage("activate");
              location.replace("/?actualizare=" + Date.now());
            } else {
              await refresh?.();
              msg("Aplicația este la zi.");
            }
          } catch {
            msg(
              "Actualizarea nu a reușit. Verifică internetul și sincronizarea.",
            );
          } finally {
            wait(false);
          }
        }}
      >
        <RefreshCw size={17} />
        <span>{title}</span>
      </button>
      {note && <div role="status">{note}</div>}
    </div>
  );
}
