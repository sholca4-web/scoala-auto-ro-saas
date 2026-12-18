// Înlocuiți numai cu originea HTTPS a aplicației proprii.
const origin = "https://autopilot.example";
const out = document.querySelector("output");
document.addEventListener("click", async (e) => {
  try {
    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });
    if (e.target.id === "clear") {
      await chrome.storage.session.clear();
      out.textContent = "Date șterse.";
    }
    if (e.target.id === "read") {
      if (new URL(tab.url).origin !== origin)
        throw Error("Deschide aplicația configurată.");
      const [{ result }] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () =>
          Array.from(
            document.querySelectorAll("input[data-arr]:checked"),
            (x) => JSON.parse(x.dataset.arr),
          ),
      });
      if (result.length !== 1) throw Error("Selectează un elev.");
      const { surname, given_name, cnp, category } = result[0];
      if (!/^[1-9]\d{12}$/.test(cnp)) throw Error("CNP invalid");
      await chrome.storage.session.set({
        person: { surname, given_name, cnp, category },
        until: Date.now() + 120000,
      });
      out.textContent = "Disponibil două minute.";
    }
    if (e.target.id === "fill") {
      const { until, person } = await chrome.storage.session.get([
        "until",
        "person",
      ]);
      if (!person || Date.now() > until) {
        await chrome.storage.session.clear();
        throw Error("Preia din nou elevul.");
      }
      if (
        ![
          "https://raportarionlinearr.ro",
          "https://www.raportarionlinearr.ro",
        ].includes(new URL(tab.url).origin)
      )
        throw Error("Deschide ARR.");
      if (
        !confirm(
          "Transferi datele pentru " +
            person.given_name +
            " " +
            person.surname +
            "?",
        )
      )
        return;
      const n = await chrome.tabs.sendMessage(
        tab.id,
        { type: "arr.fill", person },
        { frameId: 0 },
      );
      await chrome.storage.session.clear();
      out.textContent = n + " câmpuri completate. Verifică formularul.";
    }
  } catch (err) {
    out.textContent = err.message;
  }
});
