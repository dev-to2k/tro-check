import { checkBill } from "./tariff.js";

export const CHECK_BILL_FIELDS = {
  type: "object",
  additionalProperties: false,
  required: ["kwh", "occupants", "chargedTotal", "billingMonth"],
  properties: {
    kwh: { type: "number", minimum: 0, description: "The room's kWh for the month." },
    occupants: { type: "integer", minimum: 0, description: "People living in the room." },
    chargedTotal: { type: "number", minimum: 0, description: "Electricity only, in full đồng: 480k is 480000." },
    billingMonth: { type: "string", maxLength: 7, description: "Month on the bill, YYYY-MM." },
    landlordBillTotal: { type: "number", minimum: 0, description: "Optional. Total in đồng, VAT included, on the power company's bill to the landlord. Needs landlordBillKwh." },
    landlordBillKwh: { type: "number", minimum: 0, description: "Optional. Total kWh on that same bill." },
  },
};

export const RESULT_GUIDE = "Returns verdict: over (above both legal estimates), unclear (depends on whether the landlord declared the tenants), within, over_bill or within_bill (compared with the landlord's real bill). limit is the most the room should pay and aboveLimit the excess, in đồng with VAT. ok false gives the reason and changes nothing.";

export const CHECK_BILL = {
  name: "check_bill",
  description: `Work out what a rented room's electricity should cost in Vietnam and compare it with what the landlord charged. Changes nothing on the page. Use it for what-if questions and for other sites. ${RESULT_GUIDE}`,
  effect: "read",
  inputSchema: CHECK_BILL_FIELDS,
  execute: (args) => checkBill(args),
};
