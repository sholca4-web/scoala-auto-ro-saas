import { valid, uuid, profiles } from "./protocol.js";
const origin = "https://autopilot-pro-ro.pages.dev";
const install = (async () => {
  await chrome.storage.local.setAccessLevel({
    accessLevel: "TRUSTED_CONTEXTS",
  });
  let { installation } = await chrome.storage.local.get("installation");
  if (!uuid(installation)) {
    installation = crypto.randomUUID();
    await chrome.storage.local.set({ installation });
  }
  return installation as string;
})();
let serial = Promise.resolve();
async function run(msg: any) {
  const installation = await install;
  if (msg?.type === "hello")
    return { installation, version: chrome.runtime.getManifest().version };
  if (
    msg?.type !== "simulate" ||
    !valid(msg.job) ||
    msg.job.installation !== installation
  )
    return { state: "denied" };
  const job: import("./protocol.js").Job = msg.job;
  // Commit the attempt before opening a page. An interrupted attempt is never replayed.
  const seen = "attempt:" + job.id;
  if ((await chrome.storage.local.get(seen))[seen])
    return { state: "uncertain" };
  await chrome.storage.local.set({ [seen]: Date.now() });
  const key = crypto.randomUUID(),
    url = chrome.runtime.getURL("simulator.html") + "#" + key;
  const tab = await chrome.tabs.create({ url, active: false });
  if (!tab.id) return { state: "uncertain" };
  for (let n = 0; n < 80; n++) {
    const current = await chrome.tabs.get(tab.id);
    if (
      current.status === "complete" &&
      (!current.url || current.url === url)
    ) {
      const result = await chrome.runtime.sendMessage({ job, key });
      if (
        !["done", "conflict", "changed", "captcha", "uncertain"].includes(
          result?.state,
        )
      )
        return { state: "uncertain" };
      if (
        result.state === "done" &&
        JSON.stringify(result.values) !==
          JSON.stringify(Object.values(profiles[job.profile]))
      )
        return { state: "conflict" };
      return { state: result.state, values: result.values };
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return { state: "uncertain" };
}
chrome.runtime.onMessageExternal.addListener((msg, sender, reply) => {
  if (
    sender.origin !== origin ||
    sender.frameId !== 0 ||
    !sender.tab ||
    !sender.url ||
    new URL(sender.url).pathname !== "/"
  )
    return;
  serial = serial
    .then(() => run(msg))
    .then(reply, () => reply({ state: "uncertain" }));
  return true;
});
