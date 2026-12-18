import { decode, request, type Dictionary } from './source';
let rows: Record<string, unknown> = {};
let keys: string[] = [];
let dictionary: Dictionary = {};
async function inspect({
  table,
  code,
  filter,
  page,
  load,
}: {
  table: string;
  code: string;
  filter: string;
  page: number;
  load: boolean;
}) {
  if (load) {
    const path = 'table/' + encodeURIComponent(table) + '/all';
    const [raw, dict] = await Promise.all([
      request(path),
      request('i18n/dict/' + code + '/' + path).catch(() => '{}'),
    ]);
    const value = decode(raw);
    rows = value && typeof value === 'object' ? (value as Record<string, unknown>) : { value };
    keys = Object.keys(rows);
    dictionary = decode(dict) as Dictionary;
  }
  const q = filter.toLowerCase();
  const matches = q ? keys.filter((k) => k.toLowerCase().includes(q)) : keys;
  const key = matches[page - 1];
  const content =
    key === undefined
      ? ''
      : JSON.stringify(
          rows[key],
          (_, v: unknown) => {
            if (v && typeof v === 'object' && 'text' in v && 'id' in v) {
              const text = dictionary[String(v.id)];
              if (text) return { ...v, text };
            }
            return v;
          },
          2,
        );
  postMessage({ key, content, count: matches.length, total: keys.length });
}
self.onmessage = ({ data }) => {
  void inspect(data).catch((e: unknown) => postMessage({ error: String(e) }));
};
