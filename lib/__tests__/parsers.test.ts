import { describe, it, expect } from "vitest";
import { parseCSV, parseAmount, parseDate } from "../parsers";
import { analyze } from "../analyzer";

describe("parseAmount", () => {
  it("handles US, paren-negative, currency symbols and European formats", () => {
    expect(parseAmount("$1,234.56")).toBe(1234.56);
    expect(parseAmount("(12.99)")).toBe(-12.99);
    expect(parseAmount("-€45.00")).toBe(-45);
    expect(parseAmount("₹299.00")).toBe(299);
    expect(parseAmount("1.234,56")).toBe(1234.56); // European thousands+decimal
    expect(parseAmount("19,99")).toBe(19.99); // European decimal comma
    expect(parseAmount("1,234")).toBe(1234); // US thousands, no decimals
  });
});

describe("parseDate", () => {
  it("handles ISO, US, DMY-ambiguous and month-name formats", () => {
    expect(parseDate("2025-12-22")).toBe("2025-12-22");
    expect(parseDate("12/22/2025")).toBe("2025-12-22");
    expect(parseDate("22/12/2025")).toBe("2025-12-22"); // first > 12 => DMY
    expect(parseDate("Dec 22, 2025")).toBe("2025-12-22");
    expect(parseDate("22 Dec 2025")).toBe("2025-12-22");
  });
});

describe("parseCSV — real bank export formats", () => {
  it("Chase-style: Transaction Date / Description / Amount with negative charges", () => {
    const csv = [
      "Transaction Date,Post Date,Description,Category,Type,Amount",
      "12/01/2025,12/02/2025,NETFLIX.COM 123456,Shops,Sale,-17.99",
      "12/02/2025,12/02/2025,COFFEE SHOP,Food,Sale,-4.50",
      "12/05/2025,12/05/2025,PAYMENT THANK YOU,Credit,Payment,500.00",
    ].join("\n");
    const res = parseCSV(csv);
    expect(res.transactions).toHaveLength(3);
    const netflix = res.transactions.find((t) => t.description.includes("NETFLIX"))!;
    expect(netflix.amount).toBe(17.99);
    expect(netflix.signedAmount).toBe(-17.99); // spend = negative
    const payment = res.transactions.find((t) => t.description.includes("PAYMENT"))!;
    expect(payment.signedAmount).toBe(500); // credit = positive
  });

  it("debit/credit columns: spend lands in Debit, income in Credit", () => {
    const csv = [
      "Date,Description,Debit,Credit",
      "2025-12-01,NETFLIX.COM,17.99,",
      "2025-12-02,SALARY DEPOSIT,,2500.00",
    ].join("\n");
    const res = parseCSV(csv);
    expect(res.transactions).toHaveLength(2);
    const netflix = res.transactions[0];
    expect(netflix.amount).toBe(17.99);
    expect(netflix.signedAmount).toBe(-17.99);
    const salary = res.transactions[1];
    expect(salary.signedAmount).toBe(2500);
  });

  it("charges-positive convention: dominant sign still marks spend correctly", () => {
    const csv = [
      "Date,Payee,Amount",
      "2025-12-01,NETFLIX.COM,17.99",
      "2025-12-02,COFFEE SHOP,4.50",
      "2025-12-03,PAYMENT RECEIVED,-500.00",
    ].join("\n");
    const res = parseCSV(csv);
    expect(res.transactions[0].signedAmount).toBe(-17.99);
    expect(res.transactions[2].signedAmount).toBe(500);
  });

  it("semicolon-delimited European CSV with decimal commas", () => {
    const csv = [
      "Date;Description;Amount",
      "01/12/2025;NETFLIX.COM;17,99",
      "02/12/2025;CAFE;4,50",
    ].join("\n");
    const res = parseCSV(csv);
    expect(res.transactions).toHaveLength(2);
    expect(res.transactions[0].amount).toBeCloseTo(17.99);
  });

  it("end-to-end: payments do not pollute subscription analysis", () => {
    const csv = [
      "Transaction Date,Description,Amount",
      "06/01/2025,NETFLIX.COM,-10.99",
      "07/01/2025,NETFLIX.COM,-10.99",
      "08/01/2025,NETFLIX.COM,-17.99",
      "09/01/2025,NETFLIX.COM,-17.99",
      "09/15/2025,PAYMENT THANK YOU,500.00",
    ].join("\n");
    const result = analyze(parseCSV(csv).transactions);
    const hike = result.findings.find((f) => f.type === "SILENT_PRICE_HIKE");
    expect(hike).toBeDefined();
    expect(hike!.displayName.toLowerCase()).toContain("netflix");
    // No finding should be dominated by the $500 payment
    expect(result.kpis.totalAnnualizedSubs).toBeLessThan(1000);
  });
});
