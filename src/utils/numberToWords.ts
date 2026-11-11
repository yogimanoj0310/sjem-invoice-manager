const ones = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
  'Seventeen', 'Eighteen', 'Nineteen'
];
const tens = [
  '', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'
];

function convertLessThanOneThousand(num: number): string {
  let current = '';
  if (num >= 100) {
    current += ones[Math.floor(num / 100)] + ' Hundred ';
    num %= 100;
  }
  if (num >= 20) {
    current += tens[Math.floor(num / 10)] + ' ';
    num %= 10;
  }
  if (num > 0) {
    current += ones[num] + ' ';
  }
  return current.trim();
}

export function numberToWords(amount: number | string): string {
  const numericAmount = typeof amount === 'number' ? amount : parseFloat(String(amount || 0));
  if (isNaN(numericAmount) || numericAmount <= 0) {
    return 'Zero Rupees Only';
  }

  const rounded = Math.round(numericAmount * 100) / 100;
  const rupees = Math.floor(rounded);
  const paise = Math.round((rounded - rupees) * 100);

  let result = '';
  let num = rupees;

  const crores = Math.floor(num / 10000000);
  num %= 10000000;
  const lakhs = Math.floor(num / 100000);
  num %= 100000;
  const thousands = Math.floor(num / 1000);
  num %= 1000;
  const remainder = num;

  if (crores > 0) {
    result += convertLessThanOneThousand(crores) + ' Crore ';
  }
  if (lakhs > 0) {
    result += convertLessThanOneThousand(lakhs) + ' Lakh ';
  }
  if (thousands > 0) {
    result += convertLessThanOneThousand(thousands) + ' Thousand ';
  }
  if (remainder > 0) {
    result += convertLessThanOneThousand(remainder) + ' ';
  }

  result = result.trim();

  let finalWords = '';
  if (rupees > 0 && paise > 0) {
    finalWords = `${result} Rupees and ${convertLessThanOneThousand(paise)} Paise Only`;
  } else if (rupees > 0 && paise === 0) {
    finalWords = `${result} Rupees Only`;
  } else if (rupees === 0 && paise > 0) {
    finalWords = `${convertLessThanOneThousand(paise)} Paise Only`;
  } else {
    finalWords = 'Zero Rupees Only';
  }

  return finalWords.replace(/\s+/g, ' ').trim();
}

export const numberToIndianRupeesWords = numberToWords;
