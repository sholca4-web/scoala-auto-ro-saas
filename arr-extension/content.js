chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (
    sender.id !== chrome.runtime.id ||
    sender.url !== chrome.runtime.getURL("popup.html") ||
    message.type !== "arr.fill"
  )
    return;
  let n = 0;
  for (const [key, name] of Object.entries({
    surname: "nume",
    given_name: "prenume",
    cnp: "cnp",
    category: "categorie",
  })) {
    const el = document.querySelector('input[name="' + name + '"]');
    const v = message.person[key];
    if (
      !el ||
      !["text", "tel"].includes(el.type) ||
      !el.getClientRects().length ||
      el.disabled ||
      el.readOnly ||
      typeof v !== "string" ||
      v.length > 100
    )
      continue;
    el.value = v;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    n++;
  }
  reply(n);
});
