import { landlordMessage } from "./landlord-message.js";
import { LAW } from "./law.js";
import { formatMoney, formatMonth, formatNumber, parseKwh, parseMoney } from "./numbers.js";
import { TARIFF, checkBill, monthOf } from "./tariff.js";
import { TEXTS } from "./texts.js";

const LANGUAGE_KEY = "tro-check-language";
const METER_DIGITS = 7;
const FIELDS = ["billingMonth", "kwh", "occupants", "chargedTotal", "landlordBillTotal", "landlordBillKwh"];
const BILL_FIELDS = ["landlordBillTotal", "landlordBillKwh"];
const MONEY_FIELDS = ["chargedTotal", "landlordBillTotal"];
const EXAMPLE = { billingMonth: "2026-12", kwh: 120, occupants: 1, chargedTotal: 480000 };

const VERDICTS = {
  over: { title: "verdictOver", explain: "explainOver", tone: "alert" },
  unclear: { title: "verdictUnclear", explain: "explainUnclear", tone: "notice" },
  within: { title: "verdictWithin", explain: "explainWithin", tone: "calm" },
  over_bill: { title: "verdictOverBill", explain: "explainOverBill", tone: "alert" },
  within_bill: { title: "verdictWithinBill", explain: "explainWithinBill", tone: "calm" },
};

const byId = (id) => document.getElementById(id);

function make(tag, className, text) {
  const element = document.createElement(tag);
  element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function firstLanguage() {
  const saved = localStorage.getItem(LANGUAGE_KEY);
  if (TEXTS[saved]) return saved;
  if (navigator.language.startsWith("vi")) return "vi";
  return "en";
}

function monthsSinceTariff(now) {
  const months = [];
  const [year, month] = TARIFF.effectiveFrom.split("-").map(Number);
  const cursor = new Date(year, month - 1, 1);
  while (monthOf(cursor) <= monthOf(now)) {
    months.unshift(monthOf(cursor));
    cursor.setMonth(cursor.getMonth() + 1);
  }
  return months;
}

export class BillPage {
  constructor() {
    this.language = firstLanguage();
    this.input = null;
    this.result = null;
    this.message = null;

    this.buildMonths();
    this.buildMeter();
    this.showLanguage();

    byId("language").addEventListener("click", () => this.switchLanguage());
    byId("bill-form").addEventListener("submit", (event) => this.submitForm(event));
    byId("example").addEventListener("click", () => this.fillAndCheck(EXAMPLE));
    byId("write-message").addEventListener("click", () => this.writeOwnMessage());
    byId("copy-message").addEventListener("click", () => this.copyMessage());
    for (const id of MONEY_FIELDS) {
      byId(id).addEventListener("blur", () => this.tidyMoney(id));
    }
  }

  get texts() {
    return TEXTS[this.language];
  }

  buildMonths() {
    for (const month of monthsSinceTariff(new Date())) {
      byId("billingMonth").append(new Option(formatMonth(month), month));
    }
  }

  buildMeter() {
    for (let index = 0; index < METER_DIGITS; index += 1) {
      const drum = make("span", "drum");
      const strip = make("span", "strip");
      for (let digit = 0; digit <= 9; digit += 1) strip.append(make("span", "digit", String(digit)));
      drum.append(strip);
      byId("meter").append(drum);
    }
    this.turnMeter(0);
  }

  turnMeter(value) {
    const digits = String(value).padStart(METER_DIGITS, "0").slice(-METER_DIGITS);
    const strips = byId("meter").querySelectorAll(".strip");
    strips.forEach((strip, index) => {
      strip.style.transform = `translateY(-${digits[index]}0%)`;
    });
    byId("meter").setAttribute("aria-label", `${this.texts.meterLabel}: ${formatMoney(value, this.language)}`);
  }

  switchLanguage() {
    this.language = this.language === "vi" ? "en" : "vi";
    localStorage.setItem(LANGUAGE_KEY, this.language);
    this.showLanguage();
  }

  showLanguage() {
    const { texts } = this;
    document.documentElement.lang = this.language;
    document.title = texts.pageTitle;
    for (const element of document.querySelectorAll("[data-text]")) {
      element.textContent = texts[element.dataset.text];
    }
    this.clearErrors();
    MONEY_FIELDS.forEach((id) => this.tidyMoney(id));
    this.showLaw();
    this.showSamples();
    this.turnMeter(this.result?.aboveLimit ?? 0);
    if (this.result) this.showResult();
    if (this.message) this.showTranslation();
    document.dispatchEvent(new CustomEvent("languagechange", { detail: this.language }));
  }

  showLaw() {
    byId("law-list").replaceChildren(...LAW.map((item) => {
      const card = make("article", "law-item");
      const link = make("a", "source", item.source);
      link.href = item.url;
      link.target = "_blank";
      link.rel = "noopener";
      card.append(make("h3", "", item[this.language].title), make("p", "", item[this.language].text), link);
      return card;
    }));
  }

  showSamples() {
    byId("assistant-samples").replaceChildren(...this.texts.assistantSamples.map((sample) => {
      const row = make("li", "");
      const button = make("button", "sample", sample);
      button.type = "button";
      button.addEventListener("click", () => this.putInChat(sample));
      row.append(button);
      return row;
    }));
  }

  putInChat(sample) {
    const chat = byId("ns-input");
    if (!chat) return;
    chat.value = sample;
    chat.dispatchEvent(new Event("input", { bubbles: true }));
    chat.focus();
  }

  tidyMoney(id) {
    const value = parseMoney(byId(id).value);
    if (value > 0) byId(id).value = formatNumber(value, this.language);
  }

  readForm() {
    const input = {
      billingMonth: byId("billingMonth").value,
      kwh: parseKwh(byId("kwh").value),
      occupants: Number(byId("occupants").value),
      chargedTotal: parseMoney(byId("chargedTotal").value),
    };
    const usesBill = BILL_FIELDS.some((id) => byId(id).value.trim() !== "");
    if (usesBill) {
      input.landlordBillTotal = parseMoney(byId("landlordBillTotal").value);
      input.landlordBillKwh = parseKwh(byId("landlordBillKwh").value);
    }
    return input;
  }

  submitForm(event) {
    event.preventDefault();
    const result = this.check(this.readForm());
    if (!result.ok) {
      byId(result.field).focus();
      return;
    }
    if (matchMedia("(max-width: 860px)").matches) byId("result").scrollIntoView();
  }

  check(input) {
    const result = checkBill(input);
    this.clearErrors();
    if (!result.ok) {
      this.showError(result);
      return result;
    }
    this.input = input;
    this.result = result;
    this.showResult();
    return result;
  }

  fillAndCheck(input) {
    const result = checkBill(input);
    if (!result.ok) return result;
    byId("billingMonth").value = input.billingMonth;
    byId("kwh").value = String(input.kwh);
    byId("occupants").value = input.occupants;
    byId("chargedTotal").value = formatNumber(input.chargedTotal, this.language);
    const hasBill = input.landlordBillTotal !== undefined;
    byId("landlordBillTotal").value = hasBill ? formatNumber(input.landlordBillTotal, this.language) : "";
    byId("landlordBillKwh").value = hasBill ? String(input.landlordBillKwh) : "";
    byId("landlord-bill").open = hasBill;
    return this.check(input);
  }

  clearErrors() {
    for (const id of FIELDS) {
      byId(`${id}-error`).hidden = true;
      byId(id).removeAttribute("aria-invalid");
    }
  }

  showError({ field, code }) {
    if (BILL_FIELDS.includes(field)) byId("landlord-bill").open = true;
    byId(`${field}-error`).textContent = this.texts.errors[code];
    byId(`${field}-error`).hidden = false;
    byId(field).setAttribute("aria-invalid", "true");
  }

  showResult() {
    const { result, texts, language } = this;
    const verdict = VERDICTS[result.verdict];
    byId("empty-result").hidden = true;
    byId("result-body").hidden = false;
    byId("result").dataset.tone = verdict.tone;
    byId("verdict").textContent = texts[verdict.title];
    byId("explanation").textContent = texts[verdict.explain]
      .replace("{limit}", formatMoney(result.limit, language))
      .replace("{perKwh}", formatMoney(result.chargedPerKwh, language));
    byId("october-note").hidden = !result.mayIncludeOctoberPrices;
    this.turnMeter(result.aboveLimit);
    this.showBars();
    this.showBreakdown();
  }

  showBars() {
    const { result, texts } = this;
    const rows = [{ label: texts.barCharged, value: result.chargedTotal, tone: "charged" }];
    if (result.basis === "landlord_bill") {
      rows.push({ label: texts.barShare, value: result.limit, tone: "limit" });
    } else {
      rows.push({ label: texts.barDeclared, value: result.declaredTotal, tone: "limit" });
      rows.push({ label: texts.barUndeclared, value: result.undeclaredTotal, tone: "limit" });
    }
    const longest = Math.max(...rows.map((row) => row.value));
    byId("bars").replaceChildren(...rows.map((row) => {
      const line = make("div", `bar ${row.tone}`);
      const track = make("div", "track");
      const fill = make("div", "fill");
      fill.style.width = `${(row.value / longest) * 100}%`;
      track.append(fill);
      line.append(make("span", "bar-label", row.label), make("strong", "", formatMoney(row.value, this.language)), track);
      return line;
    }));
  }

  showBreakdown() {
    const { result, input, texts, language } = this;
    byId("breakdown").hidden = result.basis === "landlord_bill";
    const vat = `${Math.round(result.vatRate * 100)}%`;
    byId("breakdown-intro").textContent = texts.breakdownIntro
      .replace("{occupants}", input.occupants)
      .replace("{quota}", formatNumber(input.occupants / TARIFF.peoplePerQuota, language))
      .replace("{vat}", vat);
    const beforeVat = result.tierLines.reduce((sum, line) => sum + line.amount, 0);
    const rows = result.tierLines.map((line) => [
      formatNumber(line.kwh, language),
      formatMoney(line.price, language),
      formatMoney(Math.round(line.amount), language),
    ]);
    rows.push([texts.rowVat, vat, formatMoney(result.declaredTotal - Math.round(beforeVat), language)]);
    rows.push([texts.rowTotal, "", formatMoney(result.declaredTotal, language)]);
    byId("tier-rows").replaceChildren(...rows.map((cells) => {
      const row = make("tr", "");
      row.append(...cells.map((cell) => make("td", "", cell)));
      return row;
    }));
  }

  suggestedMessage() {
    return landlordMessage({ ...this.input, ...this.result });
  }

  showReadyMessage() {
    if (!this.result) return { ok: false, reason: "There is no check on the page yet. A check is needed before a message." };
    return this.showMessage(this.suggestedMessage());
  }

  writeOwnMessage() {
    this.showMessage(this.suggestedMessage());
    byId("message").scrollIntoView({ block: "center" });
    byId("message-text").focus({ preventScroll: true });
  }

  showMessage(message) {
    this.message = message;
    byId("message").hidden = false;
    byId("message-text").value = message.vietnamese;
    byId("copy-status").textContent = "";
    this.showTranslation();
    return { ok: true, shown: message.vietnamese };
  }

  showTranslation() {
    byId("message-english").hidden = this.language === "vi";
    byId("message-english-text").textContent = this.message.english;
  }

  async copyMessage() {
    const text = byId("message-text").value;
    try {
      await navigator.clipboard.writeText(text);
      byId("copy-status").textContent = this.texts.copied;
    } catch {
      byId("copy-status").textContent = this.texts.copyFailed;
    }
  }

  getState() {
    return {
      today: new Date().toLocaleDateString("en-CA"),
      pageLanguage: this.language,
      lastCheck: this.result && { input: this.input, result: this.result },
      suggestedMessage: this.result && this.suggestedMessage(),
      messageOnPage: byId("message-text").value || null,
      prices: { ...TARIFF, tiers: TARIFF.tiers.map(({ width, price }) => ({ kwh: Number.isFinite(width) ? width : "rest", price })) },
      law: LAW.map((item) => ({ ...item.en, source: item.source, url: item.url })),
      notCovered: [TEXTS.en.limitHousehold, TEXTS.en.limitShared, TEXTS.en.limitAdvice],
    };
  }
}

export const App = { page: null };

if (typeof document !== "undefined") {
  App.page = new BillPage();
}
