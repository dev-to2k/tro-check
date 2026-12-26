import { App } from "./js/app.js";
import { CHECK_BILL, CHECK_BILL_FIELDS, RESULT_GUIDE } from "./js/check-bill-action.js";

const GET_PAGE_STATE = {
  name: "get_page_state",
  description: "Read today's date, the last check on the page with its input and result, a suggested message to the landlord for that check, the message on the page, current state prices, the law with sources, and what the page does not cover. Call it before you explain the law or prices, or talk about a check made earlier, and again in each turn that needs it: the visitor can also use the page.",
  effect: "read",
  inputSchema: { type: "object", additionalProperties: false, properties: {} },
  execute: () => App.page.getState(),
};

const FILL_AND_CHECK = {
  name: "fill_and_check",
  description: `Fill the page's form with the visitor's numbers and show the result on the page. Call it only when the visitor asks to check a bill and has given the month, kWh, people in the room and amount charged. ${RESULT_GUIDE}`,
  effect: "write",
  inputSchema: CHECK_BILL_FIELDS,
  execute: (args) => App.page.fillAndCheck(args),
};

const SHOW_READY_MESSAGE = {
  name: "show_ready_message",
  description: "Put the page's own ready message in the message box. It is polite, in Vietnamese with an English translation, has the numbers of the last check and asks to see the power company's bill. Use it whenever the visitor asks for nothing beyond that. It replaces the message on the page. Nothing is sent.",
  effect: "write",
  inputSchema: { type: "object", additionalProperties: false, properties: {} },
  execute: () => App.page.showReadyMessage(),
};

const SHOW_MESSAGE = {
  name: "show_message",
  description: "Put a message you wrote to the landlord in the page's message box, where the visitor can edit and copy it. Call it only when the visitor wants something said that the ready message does not say. It replaces the message on the page. Nothing is sent.",
  effect: "write",
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["vietnamese", "english"],
    properties: {
      vietnamese: { type: "string", minLength: 1, maxLength: 800, description: "The message in Vietnamese." },
      english: { type: "string", minLength: 1, maxLength: 800, description: "The same message in English." },
    },
  },
  execute: (args) => App.page.showMessage(args),
};

export function registerActions(actions) {
  actions.register(GET_PAGE_STATE);
  actions.register(CHECK_BILL);
  actions.register(FILL_AND_CHECK);
  actions.register(SHOW_READY_MESSAGE);
  actions.register(SHOW_MESSAGE);
}
