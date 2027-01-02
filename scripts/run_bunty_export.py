import base64
import json
import subprocess
import sys
import time
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(r"d:\download\gully-rush-coimbatore")
OUT = ROOT / "scripts" / "bunty_inspect"
OUT.mkdir(parents=True, exist_ok=True)
PORT = 5199
URL = f"http://127.0.0.1:{PORT}/export_bunty.html"

print(f"Starting Vite dev server on port {PORT}...", flush=True)
vite = subprocess.Popen(
    ["cmd", "/c", "npx", "vite", "--host", "127.0.0.1", "--port", str(PORT), "--strictPort"],
    cwd=str(ROOT),
    stdout=subprocess.PIPE,
    stderr=subprocess.STDOUT,
    text=True,
)

try:
    # Wait for Vite ready
    import urllib.request
    for _ in range(40):
        try:
            with urllib.request.urlopen(URL, timeout=1) as r:
                if r.status == 200:
                    print("Vite server is ready!", flush=True)
                    break
        except Exception:
            time.sleep(0.5)
    else:
        raise RuntimeError("Vite server did not start in time")

    with sync_playwright() as p:
        browser = p.chromium.launch(
            channel="chrome",
            headless=True,
            args=[
                "--use-gl=angle",
                "--use-angle=swiftshader",
                "--enable-unsafe-swiftshader",
                "--ignore-gpu-blocklist",
                "--no-sandbox",
            ],
        )
        page = browser.new_page(viewport={"width": 900, "height": 900})
        page.on("console", lambda m: print(f"[BROWSER {m.type}] {m.text}", flush=True))
        page.on("pageerror", lambda e: print(f"[PAGEERR] {e}", flush=True))

        print("Opening export_bunty.html...", flush=True)
        page.goto(URL, wait_until="domcontentloaded", timeout=60000)

        # Wait for export ready or error (up to 180s for software WebGL canvas/geometry build)
        page.wait_for_function("() => window.__EXPORT_READY__ || window.__EXPORT_ERROR__", timeout=180000)
        err = page.evaluate("() => window.__EXPORT_ERROR__")
        if err:
            raise RuntimeError(f"Export failed in browser: {err}")

        stats = page.evaluate("() => window.__EXPORT_STATS__")
        print("EXPORT STATS:", json.dumps(stats), flush=True)

        b64 = page.evaluate("() => window.__EXPORT_GLB_B64__")
        glb_bytes = base64.b64decode(b64)
        glb_path = OUT / "bunty_pushpa_new.glb"
        glb_path.write_bytes(glb_bytes)
        print(f"Saved {glb_path} ({len(glb_bytes) / 1024 / 1024:.2f} MB)", flush=True)

        # Reload exported GLB inside Three.js via GLTFLoader to verify Shift Mode rendering!
        print("Reloading exported GLB for visual verification...", flush=True)
        page.evaluate("(b) => window.__LOAD_VERIFY_GLB__(b)", b64)
        time.sleep(0.6)

        views = [
            ("front", [0, 0.92, -2.9], [0, 0.90, 0]),
            ("back", [0, 0.92, 2.9], [0, 0.90, 0]),
            ("side", [2.9, 0.92, -0.35], [0, 0.90, 0]),
            ("head", [0.16, 1.56, -0.78], [0, 1.54, 0]),
        ]
        imgs = []
        for name, pos, tgt in views:
            page.evaluate("([p, t]) => window.__SET_VIEW__(p, t)", [pos, tgt])
            time.sleep(0.35)
            out_png = OUT / f"verify_{name}.png"
            page.locator("#c").screenshot(path=str(out_png))
            print(f"Captured {out_png.name}", flush=True)
            imgs.append(Image.open(out_png).resize((512, 512)))

        # Stitch 2x2 sheet
        sheet = Image.new("RGB", (1024, 1024), (24, 28, 34))
        sheet.paste(imgs[0], (0, 0))
        sheet.paste(imgs[1], (512, 0))
        sheet.paste(imgs[2], (0, 512))
        sheet.paste(imgs[3], (512, 512))
        sheet.save(OUT / "verify_exported_glb.png")
        print("Saved 2x2 sheet verify_exported_glb.png!", flush=True)
        browser.close()
finally:
    vite.terminate()
    try:
        vite.wait(timeout=5)
    except Exception:
        vite.kill()
