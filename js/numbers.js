export function parseMoney(text) {
  const compact = text.trim().toLowerCase().replace(/\s|đ|vnd/g, "");
  const thousands = compact.match(/^(\d+)(k|nghìn|ngàn)$/);
  if (thousands) return Number(thousands[1]) * 1000;
  const digits = compact.replace(/[.,]/g, "");
  if (!/^\d+$/.test(digits)) return NaN;
  return Number(digits);
}

export function parseKwh(text) {
  const compact = text.trim();
  if (compact === "") return NaN;
  const hasThousands = /^\d{1,3}([.,]\d{3})+$/.test(compact);
  if (hasThousands) return Number(compact.replace(/[.,]/g, ""));
  return Number(compact.replace(",", "."));
}

export function formatMoney(value, language) {
  return `${formatNumber(value, language)} đ`;
}

export function formatNumber(value, language) {
  const locale = language === "vi" ? "vi-VN" : "en-US";
  return value.toLocaleString(locale, { maximumFractionDigits: 2 });
}

export function formatMonth(billingMonth) {
  const [year, month] = billingMonth.split("-");
  return `${Number(month)}/${year}`;
}
