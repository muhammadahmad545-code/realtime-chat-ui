import { store } from './store';

const KEY = 'realtime-chat.currency';
/** Offered first. */
const COMMON = ['PKR', 'USD', 'EUR', 'GBP', 'INR', 'AED', 'SAR'];
const BY_ZONE: Record<string, string> = {
  'Asia/Karachi': 'PKR',
  'Asia/Dubai': 'AED',
  'Asia/Kolkata': 'INR',
  'Asia/Calcutta': 'INR',
  'Asia/Riyadh': 'SAR',
  'Europe/London': 'GBP',
};

/**
 * Amounts are whole hundredths, so that nothing is lost by rounding, for every currency:
 * browsers do not agree on how many decimals some of them have. Without decimals when
 * there are none: "PKR 1,200", "$12.50".
 */
export const money = (hundredths: number, currency: string) =>
  new Intl.NumberFormat([], {
    style: 'currency',
    currency,
    minimumFractionDigits: hundredths % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(hundredths / 100);

/** "1,250.50" or "1250,5" in hundredths. Null when it is not an amount. */
export function toHundredths(text: string): number | null {
  let plain = text.replace(/[\s'’]/g, '');
  // Also as in "1,50,000", which is one lakh and a half.
  if (/^\d{1,3}(,\d{2,3})*,\d{3}(\.\d*)?$/.test(plain))
    plain = plain.replace(/,/g, '');
  else if (/^\d{1,3}(\.\d{3})+,\d*$/.test(plain)) {
    plain = plain.replace(/\./g, '');
  }
  const [, whole, part = ''] = /^(\d*)[.,]?(\d*)$/.exec(plain) ?? [];
  if (whole === undefined || !(whole + part) || part.length > 2) {
    return null;
  }
  const amount = Number(whole + part.padEnd(2, '0'));
  return amount > 0 && amount <= 100_000_000_000 ? amount : null;
}

/** The same for everyone. What is left over is spread over the first few, as on the server. */
export const sharesOf = (amount: number, people: number) =>
  Array.from(
    { length: people },
    (_, i) => Math.floor(amount / people) + (i < amount % people ? 1 : 0),
  );

/** The one used last, or the one people use where this device is. */
export function usualCurrency(): string {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const usual = zone.startsWith('Europe/') ? 'EUR' : 'USD';
  return store.get(KEY) ?? BY_ZONE[zone] ?? usual;
}
export const rememberCurrency = (currency: string) => store.set(KEY, currency);

/** All that the browser knows. */
export const currencies = () => [
  ...new Set([
    ...COMMON,
    usualCurrency(),
    ...(Intl.supportedValuesOf?.('currency') ?? []),
  ]),
];
