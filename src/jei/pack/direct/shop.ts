import type { Tables } from './source';

export function shopOffers(
  t: Pick<Tables, 'ShopGoods' | 'Reward' | 'ShopChannelDevelopment'>,
  dict: Record<string, string>,
) {
  const stocks = new Map<string, { stock: bigint; lines: string[] }>();
  for (const [key, channel] of Object.entries(t.ShopChannelDevelopment)) {
    const name = dict[channel.channelName.id] || channel.channelName.text || key;
    for (const [level, row] of Object.entries(channel.channelLevelMap)) {
      row.newGoodsList.forEach((id, i) => {
        const amount = BigInt(row.newGoodsNum[i] ?? '0');
        if (amount <= 0n) return;
        const s = stocks.get(id) ?? { stock: 0n, lines: [] as string[] };
        s.stock += amount;
        s.lines.push(name + ' Lv.' + level + ' +' + amount);
        stocks.set(id, s);
      });
    }
  }
  return Object.entries(t.ShopGoods).flatMap(([id, g]) => {
    const s = stocks.get(id),
      r = t.Reward[g.rewardId],
      output = r?.itemBundles[0];
    if (
      !s ||
      !g.shopId.startsWith('domainshop_page_com_') ||
      g.unlockConditions.length ||
      g.limitCount !== '0' ||
      !output ||
      r.itemBundles.length !== 1 ||
      r.probItemBundles.length
    )
      return [];
    const scale = 10n ** BigInt(g.cnDiscount.split('.')[1]?.length ?? 0);
    const raw = BigInt(g.price) * BigInt(g.cnDiscount.replace('.', ''));
    if (raw <= 0n || raw % scale !== 0n) return [];
    return [
      {
        id,
        output,
        money: g.moneyId,
        price: String(raw / scale),
        supply: s.lines.join('、'),
        stock: String(s.stock),
        pricing: g.price + ' × ' + g.cnDiscount,
        refreshCode: g.limitCountRefreshType,
      },
    ];
  });
}

export type Offer = ReturnType<typeof shopOffers>[number] & { currency: string };

// Compare tiers only within one currency and bundle size.
export function quote(offers: Offer[], target: string, remaining: Record<string, string>) {
  if (!/^\d+$/.test(target) || BigInt(target) < 1n) return;
  let cost = 0n,
    received = 0n;
  const purchases: string[] = [];
  for (const o of [...offers].sort((a, b) => Number(a.price) - Number(b.price))) {
    const stock = remaining[o.id] ?? o.stock;
    if (!/^\d+$/.test(stock) || BigInt(stock) > BigInt(o.stock)) return;
    const size = BigInt(o.output.count);
    const needed = (BigInt(target) - received + size - 1n) / size;
    const buy = needed < BigInt(stock) ? needed : BigInt(stock);
    if (buy > 0n) purchases.push(o.price + ' × ' + buy);
    cost += buy * BigInt(o.price);
    received += buy * size;
  }
  return {
    cost,
    received,
    missing: received < BigInt(target) ? BigInt(target) - received : 0n,
    purchases,
  };
}
