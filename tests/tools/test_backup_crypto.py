#!/usr/bin/env python3
"""backup_crypto.py 자동 검증. 실행: python3 -m unittest tests/tools/test_backup_crypto.py -v  (또는 python3 이 파일)
모든 실패 사례에서 '대상 파일의 해시가 그대로'인지를 확인합니다. 테스트 비밀번호는 이 파일 안의 임시 값이며 실제 백업 비밀번호가 아닙니다."""
import base64, hashlib, json, os, subprocess, sys, tempfile, unittest, warnings
warnings.simplefilter("ignore", ResourceWarning)
HERE = os.path.dirname(os.path.abspath(__file__))
TOOL = os.path.join(HERE, '..', '..', 'tools', 'backup', 'backup_crypto.py')
PW = 'test-only-passphrase'
CAT = {'p01': {'name': '테스트A', 'videos': [{'url': 'https://www.youtube.com/watch?v=AAAAAAAAAAA', 'title': 't'}]}, 'p02': {'name': '테스트B', 'videos': None}}


def sha(p):
    return hashlib.sha256(open(p, 'rb').read()).hexdigest()


def run(*args, pw=PW):
    env = dict(os.environ); env.pop('BACKUP_PASSPHRASE', None)
    if pw is not None: env['BACKUP_PASSPHRASE'] = pw
    return subprocess.run([sys.executable, '-I', TOOL, *args], capture_output=True, text=True, env=env)


def legacy_blob(plain, pw):  # 예전(메타 없는) 포맷을 예전 코드와 똑같이 만들기
    from cryptography.hazmat.primitives import hashes
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
    salt, nonce = os.urandom(16), os.urandom(12)
    k = PBKDF2HMAC(hashes.SHA256(), 32, salt, 600000).derive(pw.encode())
    ct = AESGCM(k).encrypt(nonce, plain, b'characters-v1')
    return json.dumps({'v': 1, 'kdf': 'PBKDF2-SHA256', 'iter': 600000, 'alg': 'AES-256-GCM', 'salt': base64.b64encode(salt).decode(), 'nonce': base64.b64encode(nonce).decode(), 'ct': base64.b64encode(ct).decode()}).encode()


class T(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.mkdtemp()
        self.plain = os.path.join(self.d, 'characters.json')
        open(self.plain, 'w', encoding='utf-8').write(json.dumps(CAT, ensure_ascii=False, indent=2))
        self.enc = os.path.join(self.d, 'characters.json.enc')
        r = run('enc', self.plain, self.enc); self.assertEqual(r.returncode, 0, r.stderr)
        self.live = os.path.join(self.d, 'live.json')  # '운영 파일' 역할
        open(self.live, 'w').write('{"keep":"me"}'); self.before = sha(self.live)

    def assertUntouched(self, r):
        self.assertNotEqual(r.returncode, 0, r.stdout)
        self.assertEqual(sha(self.live), self.before, '실패했는데 대상 파일이 바뀌었어요')
        self.assertEqual([f for f in os.listdir(self.d) if f.startswith('.restore-')], [], '임시 파일이 남았어요')

    def test_roundtrip_and_meta(self):
        out = os.path.join(self.d, 'out.json')
        r = run('dec', self.enc, out); self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(open(out, 'rb').read(), open(self.plain, 'rb').read())
        m = json.load(open(self.enc))['meta']
        self.assertEqual((m['characters'], m['videos']), (2, 1)); self.assertEqual(m['sha256'], sha(self.plain)); self.assertIn('created', m)
        self.assertIn('캐릭터 2명', run('verify', self.enc).stdout)

    def test_wrong_passphrase(self): self.assertUntouched(run('dec', self.enc, self.live, pw='wrong'))
    def test_empty_passphrase(self):
        self.assertUntouched(run('dec', self.enc, self.live, pw=''))
        self.assertUntouched(run('dec', self.enc, self.live, pw=None))
        self.assertUntouched(run('enc', self.plain, os.path.join(self.d, 'x.enc'), pw='  '))

    def test_corrupt_ciphertext(self):
        o = json.load(open(self.enc)); ct = bytearray(base64.b64decode(o['ct'])); ct[5] ^= 1; o['ct'] = base64.b64encode(bytes(ct)).decode()
        bad = os.path.join(self.d, 'bad.enc'); json.dump(o, open(bad, 'w')); self.assertUntouched(run('dec', bad, self.live))

    def test_header_problems(self):
        base = json.load(open(self.enc))
        for patch in ({'v': 2}, {'kdf': 'scrypt'}, {'alg': 'AES-128-GCM'}, {'iter': 1}, {'iter': 'x'}, {'iter': 10**9}, {'salt': 'AAAA'}, {'nonce': '!!!'}, {'ct': 'AAAA'}):
            bad = os.path.join(self.d, 'h.enc'); json.dump({**base, **patch}, open(bad, 'w'))
            self.assertUntouched(run('dec', bad, self.live))
        open(os.path.join(self.d, 'n.enc'), 'w').write('not json'); self.assertUntouched(run('dec', os.path.join(self.d, 'n.enc'), self.live))
        open(os.path.join(self.d, 'l.enc'), 'w').write('[1,2]'); self.assertUntouched(run('dec', os.path.join(self.d, 'l.enc'), self.live))

    def test_unsupported_mode(self): self.assertUntouched(run('restore', self.enc, self.live))

    def test_decrypts_but_not_a_catalog(self):
        bad = os.path.join(self.d, 'nc.enc'); open(bad, 'wb').write(legacy_blob(b'{"a": 1}', PW)); self.assertUntouched(run('dec', bad, self.live))
        open(bad, 'wb').write(legacy_blob(b'not json', PW)); self.assertUntouched(run('dec', bad, self.live))

    def test_checksum_mismatch(self):
        o = json.load(open(self.enc)); o['meta']['sha256'] = '0' * 64; bad = os.path.join(self.d, 'cs.enc'); json.dump(o, open(bad, 'w')); self.assertUntouched(run('dec', bad, self.live))

    def test_write_failure_keeps_target(self):  # 대상 폴더가 없으면 임시 파일을 못 만들고 끝남
        r = run('dec', self.enc, os.path.join(self.d, 'nope', 'x.json')); self.assertNotEqual(r.returncode, 0); self.assertEqual(sha(self.live), self.before)

    def test_same_path_refused(self): self.assertUntouched(run('dec', self.live, self.live)); self.assertEqual(sha(self.live), self.before)

    def test_encrypt_rejects_non_catalog(self):
        bad = os.path.join(self.d, 'b.json'); open(bad, 'w').write('{"a": 1}'); r = run('enc', bad, os.path.join(self.d, 'b.enc')); self.assertNotEqual(r.returncode, 0)
        self.assertFalse(os.path.exists(os.path.join(self.d, 'b.enc')))

    def test_legacy_format_still_readable(self):
        old = os.path.join(self.d, 'old.enc'); open(old, 'wb').write(legacy_blob(open(self.plain, 'rb').read(), PW))
        out = os.path.join(self.d, 'old.json'); r = run('dec', old, out); self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(open(out, 'rb').read(), open(self.plain, 'rb').read()); self.assertIn('예전 형식', r.stdout)

    def test_success_replaces_atomically(self):
        r = run('dec', self.enc, self.live); self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(sha(self.live), sha(self.plain)); self.assertEqual([f for f in os.listdir(self.d) if f.startswith('.restore-')], [])


if __name__ == '__main__':
    unittest.main(verbosity=2, warnings='ignore')
