export function compact(n: number): string {
  if (n >= 1_000_000_000) return trim(n / 1_000_000_000) + "B";
  if (n >= 1_000_000) return trim(n / 1_000_000) + "M";
  if (n >= 10_000) return Math.round(n / 1000) + "K";
  if (n >= 1_000) return trim(n / 1000) + "K";
  return String(Math.round(n));
}

function trim(n: number) {
  return n >= 100 ? String(Math.round(n)) : n.toFixed(1).replace(/\.0$/, "");
}

export function hourLabel(h: number): string {
  const suffix = h < 12 ? "am" : "pm";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}${suffix}`;
}

/** Deterministic bar widths for the decorative barcode. */
export function barcode(seed: string, count = 46): number[] {
  let h = 5381;
  for (const c of seed) h = ((h << 5) + h + c.charCodeAt(0)) >>> 0;
  const bars: number[] = [];
  for (let i = 0; i < count; i++) {
    h = (Math.imul(h, 1103515245) + 12345) >>> 0;
    bars.push(1 + (h % 4));
  }
  return bars;
}
