// 한 파일 페이지 안의 큰 base64 이미지를 별도 파일로 빼는 순수 함수(WEB-01 · ASSET-01).
//   splitAssets(html, { minBytes, urlPrefix }) → { html, files: Map(이름 → Buffer), moved }
// - GitHub Pages 용 빌드에서만 써요. Claude 아티팩트는 이미지를 data: 주소로만 불러올 수 있어서 한 파일을 그대로 써요.
// - 같은 바이트는 내용 해시 이름으로 한 번만 저장돼요(중복 제거). 이름이 내용에서 정해지므로 캐시를 오래 써도 안전해요.
// - minBytes 보다 작은 이미지(아이콘·1×1 gif)는 그대로 두어요. 파일 요청만 늘어나기 때문이에요.
import { createHash } from 'node:crypto';

const EXT = { webp: 'webp', png: 'png', jpeg: 'jpg', gif: 'gif' };
// 'data:image/webp;base64,…' 한 덩어리. base64 글자(A-Z a-z 0-9 + / =)가 끝나는 곳이 주소의 끝이에요.
const URI = /data:image\/(webp|png|jpeg|gif);base64,([A-Za-z0-9+/=]+)/g;

export function splitAssets(html, { minBytes = 3000, urlPrefix = 'assets/inline/' } = {}) {
  const files = new Map(), cache = new Map();
  let moved = 0;
  const out = html.replace(URI, (all, type, b64) => {
    if (b64.length < Math.ceil(minBytes * 4 / 3)) return all;
    let hit = cache.get(all);
    if (!hit) {
      const bytes = Buffer.from(b64, 'base64');
      if (bytes.toString('base64') !== b64) return all; // 잘리거나 깨진 base64 는 건드리지 않아요
      const name = createHash('sha256').update(bytes).digest('hex').slice(0, 20) + '.' + EXT[type];
      files.set(name, bytes); hit = urlPrefix + name; cache.set(all, hit);
    }
    moved++;
    return hit;
  });
  return { html: out, files, moved };
}
