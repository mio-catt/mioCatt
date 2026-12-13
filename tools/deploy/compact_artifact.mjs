// 아티팩트용 한 파일(dist/artifact.html)만 가볍게 만드는 순수 함수(용량 한도 16MB 아끼기).
//   compactSvgUris(html, { minChars }) → { html, count, saved }
// 지도 그림(SVG)은 안에 이미 base64 JPEG 가 들어 있어요. 이걸 다시 base64 로 감싸 'data:image/svg+xml;base64,…' 로 넣으면 4/3 배로 불어나요.
// 그래서 큰 SVG 주소는 글자 그대로('data:image/svg+xml;charset=utf-8,…') 넣어요. 바깥 base64 한 겹이 사라질 뿐 그림은 한 바이트도 안 바뀌어요.
// - 주소에는 [A-Za-z0-9 - _ . ~ ! * ( ) + / = : ; , %] 만 남기고 나머지(<  >  "  #  공백  줄바꿈  한글 …)는 %XX 로 적어요.
//   (base64 글자 + / = 는 그대로 두어서 JPEG 부분은 늘어나지 않고, < 가 없어서 <script> 안에 넣어도 안전해요.)
// - GitHub Pages 용 페이지는 이 함수를 안 거쳐요(거기서는 SVG 를 파일로 빼서 바이트 그대로 내려줘요).
const SVG_B64 = /data:image\/svg\+xml;base64,([A-Za-z0-9+/=]+)/g;
const ESCAPE = /[^A-Za-z0-9\-_.~!*()+/=:;,]+/gu;

export function encodeSvgText(text) {
  return text.replace(ESCAPE, run => {
    let s = '';
    for (const b of Buffer.from(run, 'utf8')) s += '%' + b.toString(16).toUpperCase().padStart(2, '0');
    return s;
  });
}
export const COMPACT_SVG = /^data:image\/svg\+xml;charset=utf-8,[A-Za-z0-9\-_.~!*()+/=:;,%]+$/;

export function compactSvgUris(html, { minChars = 100000 } = {}) {
  let count = 0, saved = 0;
  const out = html.replace(SVG_B64, (all, b64) => {
    if (b64.length < minChars) return all;
    const bytes = Buffer.from(b64, 'base64');
    if (bytes.toString('base64') !== b64) return all;                 // 깨진 base64 는 건드리지 않아요
    const text = bytes.toString('utf8');
    if (!Buffer.from(text, 'utf8').equals(bytes)) return all;         // UTF-8 이 아니면 글자로 못 바꿔요
    const uri = 'data:image/svg+xml;charset=utf-8,' + encodeSvgText(text);
    if (uri.length >= all.length) return all;                         // 줄어들지 않으면 그대로
    count++; saved += all.length - uri.length;
    return uri;
  });
  return { html: out, count, saved };
}
