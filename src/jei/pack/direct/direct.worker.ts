import { idbGetRemoteCache, idbSetRemoteCache } from '../../utils/idb';
import { download, request } from './source';
import type { PackData } from '../../types';

import { buildPack } from './pack';

const packId = 'aef-direct';
const type = 'direct-v17';
function progress(message: string, percent: number) {
  postMessage({ progress: { message, percent } });
}
async function load(refresh: boolean) {
  progress('Direct · version', 0);
  const version = await request('version');
  if (!version || version.length > 200 || version.includes('<'))
    throw Error('Invalid Direct version');
  if (!refresh) {
    const cached = await idbGetRemoteCache(packId, type).catch(() => undefined);
    if (cached?.version === version) return cached.data as PackData;
  }
  const source = await download(progress);
  progress('Direct · indexing', 0.92);
  const pack = buildPack(source, version);
  if ((await request('version')) !== version) throw Error('Direct 数据更新中，请重新加载');
  await idbSetRemoteCache({ packId, type, version, data: pack, updatedAt: Date.now() }).catch((e) =>
    console.warn('Direct cache unavailable', e),
  );
  return pack;
}
self.onmessage = ({ data }) => {
  void load(data.refresh)
    .then((pack) => {
      progress('Direct · ready', 1);
      postMessage({ pack });
    })
    .catch((e: unknown) => postMessage({ error: String(e) }));
};
