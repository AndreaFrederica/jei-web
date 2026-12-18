type Field = { key: string; value: string; valueStr: string };

// Only format the displayed value. Preserve the source decimals even in products.
export function skillText(template: string, fields: Field[]) {
  const values = new Map(fields.map((f) => [f.key, f.valueStr || f.value]));
  return template.replace(
    /\{([^{}:]+)(?::(0(?:\.0+)?%?))?\}/g,
    (token: string, expr: string, format?: string) => {
      const factors = expr.split('*').map((k) => values.get(k.trim()));
      if (!format && factors.length === 1) return factors[0] ?? token;
      let n = 1n,
        d = 1n;
      for (const v of factors) {
        if (!v || !/^[-+]?\d+(?:\.\d+)?$/.test(v)) return token;
        n *= BigInt(v.replace('.', ''));
        d *= 10n ** BigInt(v.split('.')[1]?.length ?? 0);
      }
      const percent = format?.endsWith('%');
      const places = format?.replace('%', '').split('.')[1]?.length ?? 0;
      const scaled = (n < 0n ? -n : n) * (percent ? 100n : 1n) * 10n ** BigInt(places);
      const rounded = (2n * scaled + d) / (2n * d);
      const s = rounded.toString().padStart(places + 1, '0');
      return (
        (n < 0n && rounded ? '-' : '') +
        (places ? s.slice(0, -places) + '.' + s.slice(-places) : s) +
        (percent ? '%' : '')
      );
    },
  );
}
