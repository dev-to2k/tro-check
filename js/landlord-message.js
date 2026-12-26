function monthYear(billingMonth) {
  const [year, month] = billingMonth.split("-");
  return `${Number(month)}/${year}`;
}

function amount(value, locale) {
  return `${value.toLocaleString(locale)}đ`;
}

export function landlordMessage({ kwh, billingMonth, chargedTotal, basis, limit, aboveLimit }) {
  const month = monthYear(billingMonth);
  const hasGap = aboveLimit > 0;
  const fromBill = basis === "landlord_bill";

  const vi = [`Dạ em chào anh/chị, em gửi về tiền điện tháng ${month} của phòng em ạ.`];
  const en = [`Hello, I am writing about my room's electricity for ${month}.`];

  vi.push(`Phòng em dùng ${kwh.toLocaleString("vi-VN")} số và đã được tính ${amount(chargedTotal, "vi-VN")}.`);
  en.push(`My room used ${kwh.toLocaleString("en-US")} kWh and was charged ${amount(chargedTotal, "en-US")}.`);

  if (hasGap && fromBill) {
    vi.push(`Em chia hóa đơn điện lực theo số điện thì phần phòng em khoảng ${amount(limit, "vi-VN")}.`);
    vi.push("Anh/chị xem lại giúp em phần chênh này với ạ.");
    en.push(`Splitting the power company's bill by kWh, my room's share is about ${amount(limit, "en-US")}.`);
    en.push("Could you please look at the difference again?");
  }
  if (hasGap && !fromBill) {
    vi.push(`Em tính thử theo giá điện nhà nước thì khoảng ${amount(limit, "vi-VN")}, nên em chưa rõ phần chênh.`);
    en.push(`At state prices I get about ${amount(limit, "en-US")}, so I do not understand the difference yet.`);
  }
  if (!fromBill) {
    vi.push("Anh/chị cho em xem hóa đơn điện lực tháng này với ạ.");
    en.push("Could you please show me this month's bill from the power company?");
  }
  vi.push("Em cảm ơn anh/chị.");
  en.push("Thank you.");
  return { vietnamese: vi.join(" "), english: en.join(" ") };
}
