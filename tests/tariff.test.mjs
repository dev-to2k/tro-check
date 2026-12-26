import assert from "node:assert/strict";
import test from "node:test";
import { landlordMessage } from "../js/landlord-message.js";
import { parseKwh, parseMoney } from "../js/numbers.js";
import { checkBill, vatRateFor } from "../js/tariff.js";

const NOW = new Date(2027, 0, 5);
const BASE = { kwh: 120, occupants: 1, chargedTotal: 480000, billingMonth: "2026-12" };
const check = (changes) => checkBill({ ...BASE, ...changes }, NOW);

test("one person, 120 kWh at 4,000 đ is above both estimates", () => {
  const result = check({});
  assert.equal(result.declaredTotal, 344056);
  assert.equal(result.undeclaredTotal, 296654);
  assert.equal(result.verdict, "over");
  assert.equal(result.aboveLimit, 135944);
});

test("a charge between the two estimates stays unclear", () => {
  const result = check({ chargedTotal: 320000 });
  assert.equal(result.verdict, "unclear");
  assert.equal(result.aboveLimit, 0);
});

test("four people who use little pay tier 1, so not declaring them costs more", () => {
  const result = check({ occupants: 4, kwh: 100, chargedTotal: 200000 });
  assert.equal(result.declaredTotal, 205308);
  assert.equal(result.undeclaredTotal, 247212);
  assert.equal(result.verdict, "within");
});

test("every tier is used at 800 kWh for four people", () => {
  const result = check({ occupants: 4, kwh: 800 });
  assert.equal(result.tierLines.length, 5);
  assert.equal(result.tierLines.reduce((sum, line) => sum + line.amount, 0), 2419000);
});

test("landlords who round to the next thousand are not called overcharging", () => {
  assert.equal(check({ chargedTotal: 345000 }).verdict, "unclear");
  assert.equal(check({ chargedTotal: 345100 }).verdict, "over");
});

test("the landlord's real bill replaces the estimate", () => {
  const bill = { landlordBillTotal: 2650000, landlordBillKwh: 850 };
  const result = check({ ...bill, chargedTotal: 420000 });
  assert.equal(result.limit, 374118);
  assert.equal(result.verdict, "over_bill");
  assert.equal(result.aboveLimit, 45882);
  assert.equal(check({ ...bill, chargedTotal: 374000 }).verdict, "within_bill");
});

test("VAT is 8% through 2026 and 10% from 2027", () => {
  assert.equal(vatRateFor("2026-12"), 0.08);
  assert.equal(vatRateFor("2027-01"), 0.1);
  assert.equal(check({ billingMonth: "2027-01" }).declaredTotal, 350427);
});

test("bad input is refused with the field that caused it", () => {
  const cases = [
    [{ kwh: 0 }, "kwh"],
    [{ kwh: NaN }, "kwh"],
    [{ occupants: 0 }, "occupants"],
    [{ occupants: 1.5 }, "occupants"],
    [{ chargedTotal: 480 }, "chargedTotal"],
    [{ billingMonth: "12/2026" }, "billingMonth"],
    [{ billingMonth: "2026-10" }, "billingMonth"],
    [{ billingMonth: "2027-02" }, "billingMonth"],
    [{ landlordBillTotal: 2650000 }, "landlordBillKwh"],
    [{ landlordBillKwh: 850 }, "landlordBillTotal"],
    [{ landlordBillTotal: 2650000, landlordBillKwh: 100 }, "landlordBillKwh"],
  ];
  for (const [changes, field] of cases) {
    const result = check(changes);
    assert.equal(result.ok, false, JSON.stringify(changes));
    assert.equal(result.field, field);
    assert.ok(result.reason);
  }
});

test("money and kWh are read the way people type them", () => {
  assert.equal(parseMoney("480.000"), 480000);
  assert.equal(parseMoney("480,000 đ"), 480000);
  assert.equal(parseMoney("480k"), 480000);
  assert.ok(Number.isNaN(parseMoney("")));
  assert.ok(Number.isNaN(parseMoney("abc")));
  assert.equal(parseKwh("120,5"), 120.5);
  assert.equal(parseKwh("1.250"), 1250);
  assert.ok(Number.isNaN(parseKwh("")));
});

test("the message asks for the bill until the tenant has it", () => {
  const estimate = landlordMessage({ ...BASE, ...check({}) });
  assert.match(estimate.vietnamese, /hóa đơn điện lực/);
  assert.match(estimate.vietnamese, /344\.056đ/);
  const input = { ...BASE, chargedTotal: 420000, landlordBillTotal: 2650000, landlordBillKwh: 850 };
  const exact = landlordMessage({ ...input, ...checkBill(input, NOW) });
  assert.match(exact.vietnamese, /374\.118đ/);
  assert.doesNotMatch(exact.vietnamese, /cho em xem hóa đơn/);
});
