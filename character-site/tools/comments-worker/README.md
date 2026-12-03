# 코멘트 중계 서버 배포 (Cloudflare Workers, 무료)

사이트 코드에는 GitHub 토큰이 들어가지 않습니다. 토큰은 이 서버의 **비밀 변수**에만 둡니다.

1. https://dash.cloudflare.com → Workers & Pages → Create → **Create Worker** (이름 예: `nte-comments`) → Deploy → **Edit code**
2. 편집기의 내용을 모두 지우고 `worker.js` 전체를 붙여 넣은 뒤 **Deploy**
3. Settings → **Variables and Secrets** 에서 추가
   - `GITHUB_TOKEN` — 종류 **Secret**, 값은 `nte-comments` 저장소 하나에만 Contents(읽기·쓰기) 권한을 준 토큰
   - `REPO` — 종류 Text, 값 `mio-catt/nte-comments`
   - `ALLOWED_ORIGINS` — 종류 Text, 값 `https://mio-catt.github.io`
4. 배포된 주소(`https://nte-comments.<계정>.workers.dev`)를 `index.html` 의 `var CM_API = '';` 에 넣으면 코멘트가 켜집니다.

`test_worker.mjs` 는 GitHub 를 흉내 내는 로컬 시험용이라 배포하지 않습니다 (`node test_worker.mjs`).
