#!/usr/bin/env python3
"""DB 백업 암호화/복호화 (AES-256-GCM + PBKDF2-SHA256).
사용: python3 backup_crypto.py enc data/characters.json data/characters.json.enc
      python3 backup_crypto.py dec data/characters.json.enc data/characters.json
비밀번호는 환경변수 BACKUP_PASSPHRASE 로 전달합니다 (저장소에 저장 금지)."""
import os, sys, json, base64
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from cryptography.hazmat.primitives import hashes
IT = 600000
def key(pw, salt):
    return PBKDF2HMAC(hashes.SHA256(), 32, salt, IT).derive(pw.encode())
def main():
    mode, src, dst = sys.argv[1:4]; pw = os.environ['BACKUP_PASSPHRASE']
    data = open(src, 'rb').read()
    if mode == 'enc':
        salt, nonce = os.urandom(16), os.urandom(12)
        ct = AESGCM(key(pw, salt)).encrypt(nonce, data, b'characters-v1')
        out = {'v': 1, 'kdf': 'PBKDF2-SHA256', 'iter': IT, 'alg': 'AES-256-GCM',
               'salt': base64.b64encode(salt).decode(), 'nonce': base64.b64encode(nonce).decode(), 'ct': base64.b64encode(ct).decode()}
        open(dst, 'w').write(json.dumps(out))
    else:
        o = json.loads(data); salt = base64.b64decode(o['salt'])
        open(dst, 'wb').write(AESGCM(key(pw, salt)).decrypt(base64.b64decode(o['nonce']), base64.b64decode(o['ct']), b'characters-v1'))
main()
