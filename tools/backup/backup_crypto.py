#!/usr/bin/env python3
"""카탈로그 백업 암호화/복호화 (AES-256-GCM + PBKDF2-SHA256).

사용
  python3 backup_crypto.py enc    data/characters.json     data/characters.json.enc
  python3 backup_crypto.py dec    data/characters.json.enc 복원할/경로.json     # 운영 파일과 다른 경로를 권장
  python3 backup_crypto.py verify data/characters.json.enc                        # 복호화·검증만 하고 아무것도 쓰지 않음
비밀번호는 환경변수 BACKUP_PASSPHRASE 로만 전달합니다(저장소·파일·로그에 남기지 않음. 빈 값은 거부).

안전 규칙(복원 실패가 기존 파일을 망가뜨리지 않도록)
  1. 헤더(버전·KDF·알고리즘·반복 수·길이)를 먼저 검사하고, 지원하지 않으면 아무것도 건드리지 않고 끝냅니다.
  2. 복호화는 메모리에서 끝내고, 결과가 정상 카탈로그(catalog_check)인지·체크섬이 맞는지 확인합니다.
  3. 같은 폴더의 임시 파일에 쓴 뒤 os.replace 로 한 번에 바꿉니다. 어느 단계에서 실패해도 대상 파일은 그대로입니다.
형식: v=1 (PBKDF2-SHA256, AES-256-GCM, AAD='characters-v1'). 반복 수는 파일 헤더의 값을 그대로 씁니다(허용 범위 안에서).
새로 만든 백업에는 meta(원본 커밋·생성 시각·캐릭터/영상 수·평문 SHA-256)가 함께 들어갑니다. meta 가 없는 예전 백업도 읽을 수 있어요.
"""
import base64, datetime as dt, hashlib, json, os, subprocess, sys, tempfile
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'deploy'))
import catalog_check
from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC

AAD = b'characters-v1'
DEFAULT_ITER = 600000
ITER_MIN, ITER_MAX = 100000, 5000000   # 헤더가 이 범위를 벗어나면 거부(너무 약하거나 일부러 느리게 만든 파일 방지)
MAX_BACKUP_BYTES = 64 * 1024 * 1024


class BackupError(Exception):
    pass


def passphrase():
    pw = os.environ.get('BACKUP_PASSPHRASE', '')
    if not pw.strip():
        raise BackupError('환경변수 BACKUP_PASSPHRASE 가 비어 있어요. (값은 저장소·파일에 적지 말고 환경변수로만 넘겨 주세요)')
    return pw


def derive(pw, salt, iters):
    return PBKDF2HMAC(hashes.SHA256(), 32, salt, iters).derive(pw.encode('utf-8'))


def read_limited(path):
    if os.path.getsize(path) > MAX_BACKUP_BYTES:
        raise BackupError('파일이 너무 커요: %s' % path)
    with open(path, 'rb') as f:
        return f.read()


def git_rev():
    r = os.environ.get('BACKUP_SRC_COMMIT', '').strip()
    if r:
        return r[:40]
    try:
        return subprocess.run(['git', 'rev-parse', 'HEAD'], capture_output=True, text=True, timeout=10,
                              cwd=os.path.dirname(os.path.abspath(__file__))).stdout.strip()[:40] or None
    except Exception:
        return None


def parse_catalog(raw):
    try:
        data = json.loads(raw.decode('utf-8'))
    except (UnicodeDecodeError, ValueError) as ex:
        raise BackupError('카탈로그 JSON 으로 읽을 수 없어요: %s' % ex)
    p = catalog_check.problems(data)
    if p:
        raise BackupError('카탈로그 형식이 올바르지 않아요: ' + '; '.join(p[:5]))
    return data


def atomic_write(dst, data):
    d = os.path.dirname(os.path.abspath(dst)) or '.'
    fd, tmp = tempfile.mkstemp(prefix='.restore-', suffix='.tmp', dir=d)
    try:
        with os.fdopen(fd, 'wb') as f:
            f.write(data); f.flush(); os.fsync(f.fileno())
        if os.path.exists(dst):
            os.chmod(tmp, os.stat(dst).st_mode & 0o7777)
        os.replace(tmp, dst)
    except BaseException:
        try: os.unlink(tmp)
        except OSError: pass
        raise


def encrypt(plain, pw):
    data = parse_catalog(plain)
    chars, vids = catalog_check.stats(data)
    salt, nonce = os.urandom(16), os.urandom(12)
    ct = AESGCM(derive(pw, salt, DEFAULT_ITER)).encrypt(nonce, plain, AAD)
    out = {'v': 1, 'kdf': 'PBKDF2-SHA256', 'iter': DEFAULT_ITER, 'alg': 'AES-256-GCM',
           'salt': base64.b64encode(salt).decode(), 'nonce': base64.b64encode(nonce).decode(), 'ct': base64.b64encode(ct).decode(),
           'meta': {'src_commit': git_rev(), 'created': dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
                    'characters': chars, 'videos': vids, 'sha256': hashlib.sha256(plain).hexdigest()}}
    return json.dumps(out).encode('utf-8')


def decrypt(blob, pw):
    """복호화 + 검증. 성공하면 (평문 bytes, 카탈로그 dict, meta dict). 실패하면 BackupError."""
    try:
        o = json.loads(blob.decode('utf-8'))
    except (UnicodeDecodeError, ValueError):
        raise BackupError('백업 파일 형식이 아니에요(JSON 이 아님)')
    if not isinstance(o, dict):
        raise BackupError('백업 파일 형식이 아니에요')
    if o.get('v') != 1:
        raise BackupError('지원하지 않는 백업 버전이에요: %r (이 도구는 v1 만 읽어요)' % (o.get('v'),))
    if o.get('kdf') != 'PBKDF2-SHA256' or o.get('alg') != 'AES-256-GCM':
        raise BackupError('지원하지 않는 암호 방식이에요: %r / %r' % (o.get('kdf'), o.get('alg')))
    it = o.get('iter')
    if isinstance(it, bool) or not isinstance(it, int) or not (ITER_MIN <= it <= ITER_MAX):
        raise BackupError('반복 수(iter)가 올바르지 않아요: %r' % (it,))
    try:
        salt, nonce, ct = (base64.b64decode(o[k], validate=True) for k in ('salt', 'nonce', 'ct'))
    except Exception:
        raise BackupError('salt/nonce/ct 가 올바른 base64 가 아니에요')
    if len(salt) != 16 or len(nonce) != 12 or len(ct) < 16:
        raise BackupError('salt/nonce/ct 길이가 올바르지 않아요')
    try:
        plain = AESGCM(derive(pw, salt, it)).decrypt(nonce, ct, AAD)
    except InvalidTag:
        raise BackupError('복호화에 실패했어요. 비밀번호가 틀렸거나 백업이 손상되었어요.')
    data = parse_catalog(plain)
    meta = o.get('meta') if isinstance(o.get('meta'), dict) else {}
    if meta.get('sha256') and meta['sha256'] != hashlib.sha256(plain).hexdigest():
        raise BackupError('체크섬이 맞지 않아요(meta.sha256). 백업이 손상되었을 수 있어요.')
    return plain, data, meta


def describe(data, meta):
    chars, vids = catalog_check.stats(data)
    s = '캐릭터 %d명, 영상 %d개' % (chars, vids)
    if meta:
        s += ' · 백업 원본 커밋 %s · 생성 %s' % (meta.get('src_commit') or '기록 없음', meta.get('created') or '기록 없음')
    else:
        s += ' · (예전 형식: 원본 커밋/생성 시각 기록 없음)'
    return s


def main(argv):
    if len(argv) < 2 or argv[0] not in ('enc', 'dec', 'verify') or (argv[0] != 'verify' and len(argv) != 3) or (argv[0] == 'verify' and len(argv) != 2):
        print(__doc__); return 2
    mode, src = argv[0], argv[1]
    try:
        pw = passphrase()
        blob = read_limited(src)
        if mode == 'enc':
            dst = argv[2]
            if os.path.abspath(src) == os.path.abspath(dst):
                raise BackupError('원본과 대상이 같아요')
            atomic_write(dst, encrypt(blob, pw))
            print('암호화 완료: %s' % dst)
        else:
            plain, data, meta = decrypt(blob, pw)
            if mode == 'verify':
                print('검증 완료 · ' + describe(data, meta))
            else:
                dst = argv[2]
                if os.path.abspath(src) == os.path.abspath(dst):
                    raise BackupError('백업 파일 자신을 대상으로 복원할 수 없어요')
                atomic_write(dst, plain)
                print('복원 완료: %s · %s' % (dst, describe(data, meta)))
        return 0
    except BackupError as ex:
        print('실패: %s (대상 파일은 건드리지 않았어요)' % ex, file=sys.stderr); return 1
    except OSError as ex:
        print('파일 오류: %s (대상 파일은 건드리지 않았어요)' % ex, file=sys.stderr); return 1


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
