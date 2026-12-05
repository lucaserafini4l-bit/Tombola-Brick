# -*- coding: utf-8 -*-
"""Genera le 90 figure della tombola con l'API Higgsfield (modello Grok Image 2.0, con foto di riferimento).

Credenziali: file `.env` nella cartella del progetto (HIGGSFIELD_API_KEY / HIGGSFIELD_API_SECRET).
Il file .env e le foto in tools/refs/ NON vengono mai pubblicati (sono nel .gitignore).

Uso (dalla cartella del progetto):
  python tools/generate_images.py --estimate            # stima il costo, non genera nulla
  python tools/generate_images.py --only 1,2,3          # genera solo alcune figure (prova)
  python tools/generate_images.py                       # genera tutte le mancanti
  python tools/generate_images.py --max-usd 12          # si ferma se la stima supera il tetto
  python tools/generate_images.py --force --only 5      # rigenera una figura
"""
import argparse, json, os, sys, time, uuid, io, threading, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor, as_completed

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
API = "https://api.higgsfield.ai"
MODEL = "xai/grok-imagine-image-2.0"
CACHE = os.path.join(ROOT, "tools", ".cache")
REFS_DIR = os.path.join(ROOT, "tools", "refs")
IMG_DIR = os.path.join(ROOT, "images")
OUT_SIZE = 768  # lato massimo dei file salvati (leggeri per GitHub Pages)
FACE_REF = 3    # primo piano del viso, aggiunto sempre come secondo riferimento
lock = threading.Lock()


def load_env():
    env = {}
    p = os.path.join(ROOT, ".env")
    if os.path.exists(p):
        for line in open(p, encoding="utf-8"):
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            env[k.strip()] = v.strip().strip('"').strip("'")
    kid = env.get("HIGGSFIELD_API_KEY") or os.environ.get("HIGGSFIELD_API_KEY", "")
    sec = env.get("HIGGSFIELD_API_SECRET") or os.environ.get("HIGGSFIELD_API_SECRET", "")
    if kid and not sec and ":" in kid:
        kid, sec = kid.split(":", 1)
    if not kid or not sec:
        sys.exit("Manca la chiave: compila HIGGSFIELD_API_KEY (e HIGGSFIELD_API_SECRET) nel file .env")
    return "Key %s:%s" % (kid, sec)


AUTH = None


def http(method, url, body=None, headers=None, auth=True, timeout=120, raw=False):
    h = {"Content-Type": "application/json", "User-Agent": "tombola-trece/1.0"}
    if auth:
        h["Authorization"] = AUTH
    if headers:
        h.update(headers)
    data = body if isinstance(body, (bytes, type(None))) else json.dumps(body).encode()
    for attempt in range(6):
        req = urllib.request.Request(url, data=data, method=method, headers=h)
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                b = r.read()
                return b if raw else (json.loads(b) if b else {})
        except urllib.error.HTTPError as e:
            txt = e.read().decode("utf-8", "replace")[:400]
            if e.code in (429, 502, 503, 504) and attempt < 5:
                time.sleep(2 + attempt * 3)
                continue
            raise RuntimeError("HTTP %s %s -> %s" % (e.code, url.split("?")[0], txt))
        except (urllib.error.URLError, TimeoutError) as e:
            if attempt < 5:
                time.sleep(2 + attempt * 2)
                continue
            raise RuntimeError("rete: %s" % e)


def upload_refs():
    """Carica le foto di riferimento (una volta) e restituisce {n: public_url}."""
    os.makedirs(CACHE, exist_ok=True)
    cp = os.path.join(CACHE, "refs.json")
    cache = json.load(open(cp)) if os.path.exists(cp) else {}
    now = time.time()
    for n in range(1, 8):
        f = os.path.join(REFS_DIR, "ref%d.jpg" % n)
        if not os.path.exists(f):
            continue
        c = cache.get(str(n))
        if c and now - c["t"] < 6 * 3600:
            continue
        up = http("POST", API + "/files/generate-upload-url", {"content_type": "image/jpeg"})
        hdrs = dict(up.get("upload_headers") or {"Content-Type": "image/jpeg"})
        http("PUT", up["upload_url"], open(f, "rb").read(), headers=hdrs, auth=False, raw=True)
        cache[str(n)] = {"url": up["public_url"], "t": now}
        print("  riferimento %d caricato" % n)
    json.dump(cache, open(cp, "w"))
    return {int(k): v["url"] for k, v in cache.items()}


def payload(item, refs):
    ids = [item["ref"]] + ([FACE_REF] if item["ref"] != FACE_REF else [1])
    urls = [refs[i] for i in ids if i in refs]
    return {"prompt": item["prompt"], "image_urls": urls, "aspect_ratio": "1:1", "resolution": "1k", "quality": "medium"}


def estimate(item, refs):
    r = http("POST", API + "/estimate/" + MODEL, payload(item, refs))
    return float(r.get("usd", 0))


def save_image(data, n):
    from PIL import Image
    im = Image.open(io.BytesIO(data)).convert("RGB")
    w, h = im.size
    s = OUT_SIZE / max(w, h)
    if s < 1:
        im = im.resize((round(w * s), round(h * s)), Image.LANCZOS)
    os.makedirs(IMG_DIR, exist_ok=True)
    path = os.path.join(IMG_DIR, "%02d.jpg" % n)
    im.save(path, "JPEG", quality=86, optimize=True)
    return path


def generate_one(item, refs, tag):
    n = item["n"]
    idem = str(uuid.uuid5(uuid.NAMESPACE_URL, "tombola-trece/%s/%d" % (tag, n)))
    sub = http("POST", API + "/" + MODEL, payload(item, refs), headers={"Idempotency-Key": idem})
    rid = sub.get("request_id")
    url = sub.get("status_url") or (API + "/requests/%s/status" % rid)
    t0 = time.time()
    while True:
        st = http("GET", url)
        s = st.get("status")
        if s == "completed":
            img = (st.get("images") or [{}])[0].get("url")
            if not img:
                raise RuntimeError("completato senza immagine")
            data = http("GET", img, auth=False, raw=True, headers={"Content-Type": "*/*"})
            return save_image(data, n)
        if s in ("failed", "nsfw", "canceled"):
            raise RuntimeError("stato %s (%s)" % (s, json.dumps(st)[:200]))
        if time.time() - t0 > 600:
            raise RuntimeError("timeout")
        time.sleep(3)


def main():
    global AUTH
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", help="numeri separati da virgola o intervalli (es. 1,2,10-15)")
    ap.add_argument("--estimate", action="store_true", help="solo stima del costo")
    ap.add_argument("--force", action="store_true", help="rigenera anche se il file esiste")
    ap.add_argument("--max-usd", type=float, default=None, help="tetto di spesa stimata")
    ap.add_argument("--workers", type=int, default=4)
    ap.add_argument("--tag", default="v1", help="cambia per ottenere una nuova versione (nuova idempotenza)")
    a = ap.parse_args()

    items = json.load(open(os.path.join(ROOT, "data", "names.json"), encoding="utf-8"))
    want = None
    if a.only:
        want = set()
        for part in a.only.split(","):
            if "-" in part:
                x, y = part.split("-")
                want.update(range(int(x), int(y) + 1))
            else:
                want.add(int(part))
    todo = [i for i in items if (want is None or i["n"] in want)
            and (a.force or not os.path.exists(os.path.join(IMG_DIR, "%02d.jpg" % i["n"])))]
    if not todo:
        print("Niente da fare: tutte le immagini richieste esistono gia'.")
        return

    AUTH = load_env()
    print("Carico le foto di riferimento…")
    refs = upload_refs()
    if not refs:
        sys.exit("Nessuna foto trovata in tools/refs/")

    one = estimate(todo[0], refs)
    total = one * len(todo)
    print("Stima: ~%.3f USD a immagine x %d = ~%.2f USD" % (one, len(todo), total))
    if a.estimate:
        return
    if a.max_usd is not None and total > a.max_usd:
        sys.exit("Stima %.2f USD sopra il tetto %.2f: interrompo." % (total, a.max_usd))

    ok, ko = 0, []
    with ThreadPoolExecutor(max_workers=a.workers) as ex:
        futs = {ex.submit(generate_one, it, refs, a.tag): it for it in todo}
        for f in as_completed(futs):
            it = futs[f]
            try:
                f.result()
                ok += 1
                print("  ok  %02d %s  (%d/%d)" % (it["n"], it["name"], ok, len(todo)))
            except Exception as e:
                ko.append(it["n"])
                print("  ERR %02d %s: %s" % (it["n"], it["name"], str(e)[:200]))
    print("Fatto: %d ok, %d errori %s" % (ok, len(ko), sorted(ko) if ko else ""))
    if ko:
        print("Rilancia lo stesso comando: genera solo quelle mancanti.")


if __name__ == "__main__":
    main()
