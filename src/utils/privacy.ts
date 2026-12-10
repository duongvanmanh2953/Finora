const currencyAmount = /(?<![\p{L}\p{N}])(?:[+-]?\s*\d(?:[\d., ]*\d)?\s*(?:₫|đồng|đ|vnđ|vnd|usd|\$)|(?:₫|đồng|đ|vnđ|vnd|usd|\$)\s*[+-]?\s*\d(?:[\d., ]*\d)?)(?![\p{L}\p{N}])/giu;
const abbreviatedAmount = /(?<![\p{L}\p{N}])[+-]?\s*\d[\d.,]*\s*(?:nghìn|ngàn|triệu|tỷ|tỉ|tr|k)(?![\p{L}\p{N}])/giu;

/** Replaces currency amounts in free-form text while preserving dates and percentages. */
export function maskFinancialText(text: string, replacement = '••••••'): string {
  return text.replace(currencyAmount, replacement).replace(abbreviatedAmount, replacement);
}
