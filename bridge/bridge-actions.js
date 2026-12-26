import { CHECK_BILL } from "../js/check-bill-action.js";

export function registerActions(actions) {
  actions.register({ ...CHECK_BILL, availability: "bridge", callerOrigins: ["*"] });
}
