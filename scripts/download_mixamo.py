"""تحميل شخصيات Mixamo (FBX) عبر API الرسمي باستعمال جلسة المتصفح المسجل فيها.

- يجد access_token صالحاً من تخزين متصفح OpenCode المحلي (LevelDB) أو من
  المتغير البيئي MIXAMO_ACCESS_TOKEN — ولا يطبعه أبداً.
- يبحث عن الشخصيات المطلوبة بالاسم، يطلب التصدير بصيغة FBX Binary + T-Pose،
  ينتظر رابط S3 في رد المراقبة، ثم ينزّل الملف إلى incoming-mixamo/characters/.

الاستعمال:
  python scripts/download_mixamo.py Chad Brian Alex Josh
"""

import json
import os
import re
import shutil
import sys
import time
import urllib.error
import urllib.request

JWT_RE = re.compile(rb"eyJ[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]+")
DEST = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "incoming-mixamo", "characters")


def find_tokens():
    env_tok = os.environ.get("MIXAMO_ACCESS_TOKEN", "").strip()
    if env_tok:
        return [env_tok]
    roots = [os.environ.get("APPDATA", ""), os.environ.get("LOCALAPPDATA", "")]
    out, seen = [], set()
    for root in roots:
        if not root or not os.path.isdir(root):
            continue
        for dirpath, dirnames, filenames in os.walk(root):
            if dirpath[len(root):].count(os.sep) > 8:
                dirnames[:] = []
                continue
            if os.path.basename(dirpath) != "leveldb" or "Local Storage" not in dirpath:
                continue
            if "opencode" not in dirpath.lower() and "browser-profile" not in dirpath.lower():
                continue
            for fn in filenames:
                if not fn.endswith((".ldb", ".log")):
                    continue
                path = os.path.join(dirpath, fn)
                try:
                    if os.path.getsize(path) > 60 * 1024 * 1024:
                        continue
                    data = open(path, "rb").read()
                except Exception:
                    continue
                for m in JWT_RE.finditer(data):
                    if b"access_token" in data[max(0, m.start() - 300): m.start()]:
                        tok = m.group(0).decode()
                        if tok not in seen:
                            seen.add(tok)
                            out.append(tok)
    return out


def api(method, url, token, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(
        url, data=data, method=method,
        headers={
            "x-api-key": "mixamo2",
            "Authorization": "Bearer " + token,
            "Accept": "application/json",
            "Content-Type": "application/json",
            "Origin": "https://www.mixamo.com",
            "Referer": "https://www.mixamo.com/",
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return r.status, r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode("utf-8", "replace")[:400]
    except Exception as e:
        return -1, str(e)


def deep_find_url(obj):
    if isinstance(obj, str) and "mixamo-storage-prod" in obj:
        return obj
    if isinstance(obj, dict):
        for v in obj.values():
            r = deep_find_url(v)
            if r:
                return r
    if isinstance(obj, list):
        for v in obj:
            r = deep_find_url(v)
            if r:
                return r
    return ""


def valid_token(tokens):
    for tok in tokens:
        status, _ = api("GET", "https://www.mixamo.com/api/v1/characters?page=1&limit=1", tok)
        if status == 200:
            return tok
    return None


def list_characters(token):
    chars = {}
    for page in range(1, 8):
        status, body = api("GET", f"https://www.mixamo.com/api/v1/characters?page={page}&limit=48", token)
        if status != 200:
            print(f"list page {page}: status {status}")
            break
        items = json.loads(body)
        if not items:
            break
        new = 0
        for it in items:
            name = it.get("name", "")
            if name and name not in chars:
                chars[name] = it.get("uuid", "")
                new += 1
        print(f"page {page}: +{new} (total {len(chars)})")
        if new == 0 or len(items) < 48:
            break
    return chars


def download_one(token, name, uuid):
    dest = os.path.join(DEST, f"{name}.fbx")
    if os.path.exists(dest) and os.path.getsize(dest) > 1024 * 1024:
        with open(dest, "rb") as f:
            if f.read(7) == b"Kaydara":
                print(f"{name}: already downloaded ({os.path.getsize(dest)} bytes), skip")
                return True
    status, body = api(
        "POST", "https://www.mixamo.com/api/v1/animations/export", token,
        {"gms_hash": None, "preferences": {"format": "fbx7_2019", "mesh": "t-pose"},
         "character_id": uuid, "type": "Character", "product_name": name},
    )
    print(f"{name}: export POST status {status}")
    if status not in (200, 202):
        print("  body:", body[:300])
        return False
    url = ""
    for _ in range(60):
        time.sleep(2)
        st, b = api("GET", f"https://www.mixamo.com/api/v1/characters/{uuid}/monitor", token)
        if st == 200:
            try:
                url = deep_find_url(json.loads(b))
            except Exception:
                pass
        if url:
            break
    if not url:
        print(f"{name}: download URL not found via monitor")
        return False
    os.makedirs(DEST, exist_ok=True)
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=600) as r, open(dest, "wb") as f:
        shutil.copyfileobj(r, f, 1024 * 1024)
    print(f"{name}: saved {dest} ({os.path.getsize(dest)} bytes)")
    return True


def main():
    names = sys.argv[1:] or ["Chad", "Brian", "Alex", "Josh"]
    tokens = find_tokens()
    print(f"token candidates: {len(tokens)}")
    token = valid_token(tokens)
    if not token:
        print("ERROR: no valid Mixamo token found (سجّل الدخول في متصفح Mixamo أولاً)")
        return 1
    chars = list_characters(token)
    ok = 0
    for name in names:
        uuid = None
        for k, v in chars.items():
            if k.lower() == name.lower():
                uuid = v
                break
        if not uuid:
            print(f"{name}: NOT FOUND in catalog")
            continue
        print(f"{name}: uuid={uuid}")
        if download_one(token, name, uuid):
            ok += 1
    print(f"done: {ok}/{len(names)} downloaded")
    return 0 if ok == len(names) else 1


if __name__ == "__main__":
    sys.exit(main())
