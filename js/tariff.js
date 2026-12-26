export const TARIFF = {
  decision: "2892/QĐ-BCT",
  effectiveFrom: "2026-11",
  tiers: [
    { width: 100, price: 1901 },
    { width: 100, price: 2289 },
    { width: 200, price: 2894 },
    { width: 300, price: 3456 },
    { width: Infinity, price: 3844 },
  ],
  undeclaredPrice: 2289,
  peoplePerQuota: 4,
};

const REDUCED_VAT = { rate: 0.08, lastMonth: "2026-12" };
const STANDARD_VAT = 0.1;
const ROUNDING = 1000;

const REFUSALS = {
  kwh: "kWh must be above 0.",
  occupants: "The number of people living in the room must be a whole number, 1 or more.",
  chargedTotal: "The amount charged must be in full đồng, for example 480000 and not 480.",
  monthFormat: "The billing month must look like 2026-12.",
  monthTooEarly: `This site only has prices from ${TARIFF.effectiveFrom} on.`,
  monthInFuture: "That month has not started yet.",
  bill: "The landlord's bill needs both its total in đồng and its kWh, and its kWh cannot be less than the room's.",
};

function refuse(field, code) {
  return { ok: false, field, code, reason: REFUSALS[code] };
}

function isMissing(value) {
  return value === undefined || value === null;
}

export function monthOf(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function vatRateFor(billingMonth) {
  if (billingMonth <= REDUCED_VAT.lastMonth) return REDUCED_VAT.rate;
  return STANDARD_VAT;
}

function findProblem(input, currentMonth) {
  const { kwh, occupants, chargedTotal, billingMonth, landlordBillTotal, landlordBillKwh } = input;
  if (!(kwh > 0)) return refuse("kwh", "kwh");
  if (!Number.isInteger(occupants) || occupants < 1) return refuse("occupants", "occupants");
  if (!(chargedTotal >= ROUNDING)) return refuse("chargedTotal", "chargedTotal");
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(billingMonth ?? "")) return refuse("billingMonth", "monthFormat");
  if (billingMonth < TARIFF.effectiveFrom) return refuse("billingMonth", "monthTooEarly");
  if (billingMonth > currentMonth) return refuse("billingMonth", "monthInFuture");
  if (isMissing(landlordBillTotal) && isMissing(landlordBillKwh)) return null;
  if (!(landlordBillTotal >= ROUNDING)) return refuse("landlordBillTotal", "bill");
  if (!(landlordBillKwh >= kwh)) return refuse("landlordBillKwh", "bill");
  return null;
}

function splitIntoTiers(kwh, quota) {
  const lines = [];
  let remaining = kwh;
  for (const { width, price } of TARIFF.tiers) {
    if (remaining <= 0) break;
    const used = Math.min(remaining, width * quota);
    lines.push({ kwh: used, price, amount: used * price });
    remaining -= used;
  }
  return lines;
}

function verdictFromBill(chargedTotal, share) {
  if (chargedTotal > share + ROUNDING) return "over_bill";
  return "within_bill";
}

function verdictFromEstimate(chargedTotal, low, high) {
  if (chargedTotal > high + ROUNDING) return "over";
  if (chargedTotal > low + ROUNDING) return "unclear";
  return "within";
}

export function checkBill(input, now = new Date()) {
  const problem = findProblem(input, monthOf(now));
  if (problem) return problem;

  const { kwh, occupants, chargedTotal, billingMonth, landlordBillTotal, landlordBillKwh } = input;
  const vatRate = vatRateFor(billingMonth);
  const withVat = (amount) => Math.round(amount * (1 + vatRate));

  const tierLines = splitIntoTiers(kwh, occupants / TARIFF.peoplePerQuota);
  const declaredTotal = withVat(tierLines.reduce((sum, line) => sum + line.amount, 0));
  const undeclaredTotal = withVat(kwh * TARIFF.undeclaredPrice);
  const low = Math.min(declaredTotal, undeclaredTotal);
  const high = Math.max(declaredTotal, undeclaredTotal);

  const result = {
    ok: true,
    basis: "estimate",
    verdict: verdictFromEstimate(chargedTotal, low, high),
    limit: high,
    chargedTotal,
    chargedPerKwh: Math.round(chargedTotal / kwh),
    vatRate,
    declaredTotal,
    undeclaredTotal,
    tierLines,
    mayIncludeOctoberPrices: billingMonth === TARIFF.effectiveFrom,
  };

  if (!isMissing(landlordBillTotal)) {
    const share = Math.round((landlordBillTotal * kwh) / landlordBillKwh);
    result.basis = "landlord_bill";
    result.verdict = verdictFromBill(chargedTotal, share);
    result.limit = share;
  }
  const isOver = result.verdict.startsWith("over");
  result.aboveLimit = isOver ? chargedTotal - result.limit : 0;
  return result;
}
