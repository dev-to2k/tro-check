import { App } from "./js/app.js";
import { TEXTS } from "./js/texts.js";

let statusKey = "assistantLoading";
let greeted = false;

function showStatus() {
  const texts = TEXTS[App.page.language];
  document.getElementById("assistant-status").textContent = texts[statusKey];
  const firstMessage = document.querySelector("#ns-msgs .ns-msg.bot");
  if (greeted && firstMessage) firstMessage.textContent = texts.assistantGreeting;
}

function needsKey(engine) {
  const hasOwnKey = engine.byokKey && engine.byokKey !== "demo";
  return !engine.mockLLM && !engine.publisherFundedLLM && !hasOwnKey;
}

async function start() {
  document.addEventListener("languagechange", showStatus);
  showStatus();
  const siteBase = new URL("./", import.meta.url).href;
  try {
    const { boot } = await import("./runtime/index.js");
    const { engine } = await boot("#agent-app", {
      originUrl: siteBase,
      sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
    });
    greeted = !needsKey(engine);
    statusKey = greeted ? "assistantReady" : "assistantNeedsKey";
  } catch (error) {
    statusKey = "assistantFailed";
    console.error("Assistant startup failed", error);
  }
  showStatus();
}

await start();
