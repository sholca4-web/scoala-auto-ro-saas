import { createClient } from "@supabase/supabase-js";
import { useEffect, useRef, useState } from "react";

// Only PKCE verifiers survive opening the email in a second tab.
// Never import a recovery session into the school app.
function recoveryAuth() {
  const memory = new Map<string, string>();
  const persistent = (key: string) => key.endsWith("-code-verifier");
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: {
        storageKey: "axis-recovery",
        flowType: "pkce",
        detectSessionInUrl: false,
        autoRefreshToken: false,
        storage: {
          getItem: (key) =>
            persistent(key)
              ? localStorage.getItem(key)
              : (memory.get(key) ?? null),
          setItem(key, value) {
            if (persistent(key)) localStorage.setItem(key, value);
            else memory.set(key, value);
          },
          removeItem(key) {
            if (persistent(key)) localStorage.removeItem(key);
            else memory.delete(key);
          },
        },
      },
    },
  ).auth;
}
export function Recovery({ code, exit }: { code: string; exit: () => void }) {
  const auth = useRef<ReturnType<typeof recoveryAuth> | null>(null);
  const [step, set] = useState(code ? "check" : "mail"),
    [busy, wait] = useState(false),
    [error, notice] = useState(""),
    [factor, choose] = useState("");
  useEffect(() => {
    if (!code || auth.current) return;
    history.replaceState(null, "", location.pathname);
    const api = (auth.current = recoveryAuth());
    api
      .exchangeCodeForSession(code)
      .then(({ data, error }) => {
        if (
          error ||
          !("redirectType" in data) ||
          data.redirectType !== "recovery" ||
          !data.session
        )
          throw Error();
        const totp = data.user?.factors?.find(
          (f) => f.status === "verified" && f.factor_type === "totp",
        );
        choose(totp?.id || "");
        set("password");
      })
      .catch(() => {
        notice(
          "Link invalid sau expirat. Cere un link nou și deschide-l în același browser.",
        );
        set("mail");
      });
  }, [code]);
  return (
    <>
      <h2>Recuperare parolă</h2>
      {step === "check" && <p>Verific linkul…</p>}
      {step === "sent" && (
        <p>
          Dacă adresa are un cont, vei primi un link. Deschide-l în acest
          browser, pe același dispozitiv.
        </p>
      )}
      {step === "done" && (
        <p>Parola a fost schimbată. Autentifică-te din nou.</p>
      )}
      {(step === "mail" || step === "password") && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            const fields = new FormData(e.currentTarget);
            wait(true);
            notice("");
            try {
              const api = auth.current ?? (auth.current = recoveryAuth());
              if (step === "mail") {
                const { error } = await api.resetPasswordForEmail(
                  String(fields.get("email")).trim(),
                  { redirectTo: location.origin + "/" },
                );
                if (error) throw Error();
                set("sent");
              } else {
                const password = String(fields.get("password"));
                if (password !== fields.get("confirm")) {
                  notice("Parolele nu coincid.");
                  return;
                }
                if (factor) {
                  const { error } = await api.mfa.challengeAndVerify({
                    factorId: factor,
                    code: String(fields.get("otp")),
                  });
                  if (error) {
                    notice("Verifică acel cod din aplicația de autentificare.");
                    return;
                  }
                  choose("");
                }
                const { error } = await api.updateUser({ password });
                if (error) throw Error();
                set("done");
                await api.signOut({ scope: "global" }).catch(() => {});
              }
            } catch {
              notice(
                step === "mail"
                  ? "Nu am putut solicita linkul. Reîncearcă mai târziu."
                  : "Parola nu a putut fi schimbată. Verifică parola sau solicită un link nou.",
              );
            } finally {
              wait(false);
            }
          }}
        >
          {step === "mail" ? (
            <label>
              E-mail
              <input type="email" name="email" autoComplete="email" required />
            </label>
          ) : (
            <>
              <label>
                Parolă nouă · minimum 12 caractere
                <input
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  minLength={12}
                  required
                />
              </label>
              <label>
                Confirmă parola
                <input
                  name="confirm"
                  type="password"
                  autoComplete="new-password"
                  minLength={12}
                  required
                />
              </label>
              {factor && (
                <label>
                  Cod de autentificare
                  <input
                    name="otp"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    required
                  />
                </label>
              )}
            </>
          )}
          <button className="primary" disabled={busy}>
            {step === "mail" ? "Trimite linkul" : "Schimbă parola"}
          </button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
      <button disabled={busy} onClick={exit}>
        Înapoi la autentificare
      </button>
    </>
  );
}
