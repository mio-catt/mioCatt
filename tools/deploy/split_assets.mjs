// 한 파일 페이지 안의 큰 base64 이미지(webp · png · jpeg · gif · svg)를 별도 파일로 빼는 순수 함수(WEB-01 · ASSET-01).
//   splitAssets(html, { minBytes, urlPrefix, names }) → { html, files: Map(이름 → Buffer), moved }
// - GitHub Pages 용 빌드에서만 써요. Claude 아티팩트는 이미지를 data: 주소로만 불러올 수 있어서 한 파일을 그대로 써요.
// - 같은 바이트는 한 번만 저장돼요(중복 제거). 파일 이름은 NTE_img_(사용처)_(이름).확장자 예요(docs/data-model.md "이미지 파일 이름").
//   · names = { 내용 해시 앞 20자리: 'NTE_img_Ark_폭발-현장' } (apps/web/inline-names.json). 이름표에 없는 이미지는 NTE_img_Inline_<해시>.확장자 로 저장돼요.
//   · 이름은 내용 해시로 짝지어서, 그림이 바뀌면 이름표에 없는 것으로 보여 시험이 알려 줘요(같은 그림은 늘 같은 이름).
// - minBytes 보다 작은 이미지(아이콘·1×1 gif)는 그대로 두어요. 파일 요청만 늘어나기 때문이에요.
import { createHash } from 'node:crypto';

const EXT = { webp: 'webp', png: 'png', jpeg: 'jpg', gif: 'gif', 'svg+xml': 'svg' };
// 'data:image/webp;base64,…' 한 덩어리. base64 글자(A-Z a-z 0-9 + / =)가 끝나는 곳이 주소의 끝이에요.
const URI = /data:image\/(webp|png|jpeg|gif|svg\+xml);base64,([A-Za-z0-9+/=]+)/g;

export const INLINE_NAME = /^NTE_img_[A-Za-z]+_[0-9A-Za-z\uAC00-\uD7A3\u3131-\u318E-]+\.(webp|png|jpg|gif|svg)$/;
export function inlineName(hash, ext, names) {
  const base = names && Object.prototype.hasOwnProperty.call(names, hash) ? names[hash] : 'NTE_img_Inline_' + hash;
  return base + '.' + ext;
}
export function splitAssets(html, { minBytes = 3000, urlPrefix = 'assets/inline/', names = null } = {}) {
  const files = new Map(), cache = new Map();
  let moved = 0;
  const out = html.replace(URI, (all, type, b64) => {
    if (b64.length < Math.ceil(minBytes * 4 / 3)) return all;
    let hit = cache.get(all);
    if (!hit) {
      const bytes = Buffer.from(b64, 'base64');
      if (bytes.toString('base64') !== b64) return all; // 잘리거나 깨진 base64 는 건드리지 않아요
      const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 20), name = inlineName(hash, EXT[type], names);
      files.set(name, bytes); hit = urlPrefix + name; cache.set(all, hit);
    }
    moved++;
    return hit;
  });
  return { html: out, files, moved };
}
