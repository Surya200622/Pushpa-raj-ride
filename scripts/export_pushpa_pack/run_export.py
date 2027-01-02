import base64
import gzip
import io
import json
import struct
import subprocess
import time
import urllib.request
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(r"d:\download\gully-rush-coimbatore")
EXPORTER_DIR = ROOT / "scripts" / "export_pushpa_pack"
OUT_TMP = EXPORTER_DIR / "out"
OUT_TMP.mkdir(parents=True, exist_ok=True)

GAME = ROOT / "kanpur-game-main"
DIST_GAME = ROOT / "dist" / "kanpur-game"

PORT = 5198
URL = f"http://127.0.0.1:{PORT}/index.html"


def optimize_glb_webp(raw_glb: bytes, max_tex_px: int = 1024, quality: int = 84) -> bytes:
    """Converts embedded PNG textures inside a GLB to WebP (EXT_texture_webp) for tiny, crisp loads."""
    json_len, _ = struct.unpack("<II", raw_glb[12:20])
    gltf = json.loads(raw_glb[20:20 + json_len].decode("utf-8"))
    bin_start = 20 + json_len
    bin_len, _ = struct.unpack("<II", raw_glb[bin_start:bin_start + 8])
    orig_bin = raw_glb[bin_start + 8:bin_start + 8 + bin_len]

    bv_to_img = {im["bufferView"]: i for i, im in enumerate(gltf.get("images", [])) if "bufferView" in im}
    converted = {}
    for img_idx, im in enumerate(gltf.get("images", [])):
        if im.get("mimeType") not in ("image/png", "image/jpeg"):
            continue
        bv = gltf["bufferViews"][im["bufferView"]]
        off = bv.get("byteOffset", 0)
        raw = orig_bin[off:off + bv["byteLength"]]
        try:
            pil = Image.open(io.BytesIO(raw))
        except Exception:
            continue
        has_alpha = pil.mode in ("RGBA", "LA") or ("transparency" in pil.info)
        pil = pil.convert("RGBA" if has_alpha else "RGB")
        if max(pil.size) > max_tex_px:
            pil.thumbnail((max_tex_px, max_tex_px), Image.Resampling.LANCZOS)
        buf = io.BytesIO()
        pil.save(buf, format="WEBP", quality=quality, method=5)
        wb = buf.getvalue()
        converted[img_idx] = wb
        im["mimeType"] = "image/webp"

    if converted:
        ext_used = set(gltf.get("extensionsUsed", []))
        ext_used.add("EXT_texture_webp")
        gltf["extensionsUsed"] = sorted(ext_used)
        for tex in gltf.get("textures", []):
            src_idx = tex.get("source")
            if src_idx is not None and src_idx in converted:
                tex.pop("source", None)
                tex.setdefault("extensions", {})["EXT_texture_webp"] = {"source": src_idx}

    new_bin = bytearray()
    for bv_idx, bv in enumerate(gltf["bufferViews"]):
        if bv_idx in bv_to_img and bv_to_img[bv_idx] in converted:
            chunk = converted[bv_to_img[bv_idx]]
        else:
            off = bv.get("byteOffset", 0)
            chunk = orig_bin[off:off + bv["byteLength"]]
        pad = (4 - (len(new_bin) % 4)) % 4
        if pad:
            new_bin.extend(b"\x00" * pad)
        bv["byteOffset"] = len(new_bin)
        bv["byteLength"] = len(chunk)
        new_bin.extend(chunk)

    b_pad = (4 - (len(new_bin) % 4)) % 4
    if b_pad:
        new_bin.extend(b"\x00" * b_pad)
    gltf["buffers"][0]["byteLength"] = len(new_bin)

    json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    j_pad = (4 - (len(json_bytes) % 4)) % 4
    if j_pad:
        json_bytes += b" " * j_pad

    total_out = 12 + 8 + len(json_bytes) + 8 + len(new_bin)
    return (
        struct.pack("<III", 0x46546C67, 2, total_out)
        + struct.pack("<II", len(json_bytes), 0x4E4F534A)
        + json_bytes
        + struct.pack("<II", len(new_bin), 0x004E4942)
        + bytes(new_bin)
    )


def update_pak(pak_path: Path, replacements: dict[str, bytes], removals: set[str] | None = None):
    """Repacks a gzipped Kanpur .pak archive, replacing/removing specified entries."""
    removals = removals or set()
    raw = gzip.decompress(pak_path.read_bytes())
    idx_len = struct.unpack("<I", raw[:4])[0]
    entries = json.loads(raw[4:4 + idx_len].decode("utf-8"))
    off = 4 + idx_len
    new_entries = []
    new_payload = bytearray()
    replaced = []
    removed = []
    for name, sz in entries:
        chunk = raw[off:off + sz]
        off += sz
        if name in removals:
            removed.append(name)
            continue
        if name in replacements:
            chunk = replacements[name]
            replaced.append(name)
        new_entries.append([name, len(chunk)])
        new_payload.extend(chunk)

    idx_bytes = json.dumps(new_entries, separators=(",", ":")).encode("utf-8")
    uncompressed = struct.pack("<I", len(idx_bytes)) + idx_bytes + bytes(new_payload)
    pak_path.write_bytes(gzip.compress(uncompressed, compresslevel=6))
    print(f"Repacked {pak_path.name}: replaced={replaced}, removed={removed}, new_size={pak_path.stat().st_size/1024/1024:.2f} MB")


print(f"Starting Vite exporter on port {PORT}...", flush=True)
vite = subprocess.Popen(
    ["cmd", "/c", "npx", "vite", "--config", str(EXPORTER_DIR / "vite.config.ts")],
    cwd=str(ROOT),
    stdout=None,
    stderr=None,
    text=True,
)

try:
    for _ in range(40):
        try:
            with urllib.request.urlopen(URL, timeout=1) as r:
                if r.status == 200:
                    print("Exporter Vite server ready!", flush=True)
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
        page = browser.new_page(viewport={"width": 800, "height": 800})
        page.on("console", lambda m: print(f"[BROWSER {m.type}] {m.text}", flush=True))
        page.on("pageerror", lambda e: print(f"[PAGEERR] {e}", flush=True))

        print("Loading exporter page...", flush=True)
        page.goto(URL, wait_until="domcontentloaded", timeout=60000)
        page.wait_for_function("() => window.__EXPORT_READY__ || window.__EXPORT_ERROR__", timeout=240000)
        err = page.evaluate("() => window.__EXPORT_ERROR__")
        if err:
            raise RuntimeError(f"Export failed: {err}")

        # 1. Save 3 outfit full PBR texture packs at EXACT native resolution (1024 front/back, 512 sleeve/collar)
        outfit_dir = GAME / "models" / "people" / "outfits"
        outfit_dir.mkdir(parents=True, exist_ok=True)
        outfit_tex = page.evaluate("() => window.__OUTFIT_TEXTURES__")
        for key, item in outfit_tex.items():
            raw_img = base64.b64decode(item["b64"])
            pil = Image.open(io.BytesIO(raw_img)).convert("RGB")
            target_px = 1024 if ("_front_" in key or "_back_" in key) else 512
            if pil.size != (target_px, target_px):
                pil = pil.resize((target_px, target_px), Image.Resampling.LANCZOS)
            out_path = outfit_dir / f"{key}.webp"
            lossless = key.endswith("_normal") or key.endswith("_mr")
            if lossless:
                pil.save(out_path, "WEBP", quality=92, method=4)
            else:
                pil.save(out_path, "WEBP", quality=88, method=5)
            print(f"Saved outfit texture: {out_path.name} {pil.size} ({out_path.stat().st_size // 1024} KB)", flush=True)

        # 2. Save optimized GLB.z assets
        exports = page.evaluate("() => window.__EXPORTS__")
        meta_out = {}
        for name, item in exports.items():
            raw_glb = base64.b64decode(item["b64"])
            max_px = 1024 if name == "bunty" else 1024
            opt_glb = optimize_glb_webp(raw_glb, max_tex_px=max_px, quality=84)
            gz = gzip.compress(opt_glb, compresslevel=6)
            (OUT_TMP / f"{name}.glb").write_bytes(opt_glb)
            if name == "bunty":
                dst = GAME / "models" / "people" / "bunty.glb.z"
            else:
                dst = GAME / "models" / "vehicles" / f"{name}.glb.z"
            dst.write_bytes(gz)
            print(f"Deployed {dst.name}: raw={len(raw_glb)/1024/1024:.2f}MB -> opt={len(opt_glb)/1024/1024:.2f}MB -> gz={len(gz)/1024/1024:.2f}MB | meta={item['meta']}", flush=True)
            meta_out[name] = item["meta"]

        (OUT_TMP / "meta.json").write_text(json.dumps(meta_out, indent=2), encoding="utf-8")
        browser.close()

    # 3. Update models/vehicles/manifest.json with the 3 new Pushpa vehicles!
    vman_path = GAME / "models" / "vehicles" / "manifest.json"
    vman = json.loads(vman_path.read_text(encoding="utf-8"))
    for vid, display, role, mass_kg, max_kmh, extra in [
        ("pushpa_auto", "Pushpa 2 Auto Rickshaw", "player", 460, 72, {"kind": "erick", "seat_height": 0.72, "paint_colors": ["#0d5a3b"]}),
        ("pushpa_bus", "DJ Pushpa 2 Tourist Bus", "player", 8800, 92, {"kind": "car", "seat_height": 1.30, "paint_colors": ["#141418"]}),
        ("pushpa_pajero", "Pushpa 2 Mitsubishi Pajero", "player", 2050, 118, {"kind": "car", "seat_height": 0.92, "paint_colors": ["#9e1418"]}),
    ]:
        m = meta_out[vid]
        vman["vehicles"][vid] = {
            "kind": extra["kind"],
            "wheelbase": m["wheelbase"],
            "track": m["track"],
            "length": m["length"],
            "width": m["width"],
            "height": m["height"],
            "file": f"{vid}.glb",
            "lod1": None,
            "tris": m["tris"],
            "bytes": m["rawBytes"],
            "bounds": m["bounds"],
            "name": display,
            "role": role,
            "mass_kg": mass_kg,
            "seat_height": extra["seat_height"],
            "wheel_radius": m["wheel_radius"],
            "paint_colors": extra["paint_colors"],
            "axle_front_z": m["axle_front_z"],
            "axle_rear_z": m["axle_rear_z"],
            "lights": m["lights"],
            "rhd": True,
        }
    vman_bytes = json.dumps(vman, indent=1).encode("utf-8")
    vman_path.write_bytes(vman_bytes)
    print("Updated models/vehicles/manifest.json with pushpa_auto, pushpa_bus, pushpa_pajero!", flush=True)

    # 4. Update .pak archives so the game ALWAYS loads our new Pushpa Raj character + updated vehicle manifest!
    update_pak(GAME / "play-6b56fdb14c.pak", {}, removals={"models/people/bunty.glb"})
    update_pak(GAME / "start-e609d39bff.pak", {"models/vehicles/manifest.json": vman_bytes})

    # 5. Sync updated files into dist/kanpur-game if present
    if DIST_GAME.exists():
        import shutil
        shutil.copy2(GAME / "models" / "people" / "bunty.glb.z", DIST_GAME / "models" / "people" / "bunty.glb.z")
        shutil.copytree(GAME / "models" / "people" / "outfits", DIST_GAME / "models" / "people" / "outfits", dirs_exist_ok=True)
        for vid in ("pushpa_auto", "pushpa_bus", "pushpa_pajero"):
            shutil.copy2(GAME / "models" / "vehicles" / f"{vid}.glb.z", DIST_GAME / "models" / "vehicles" / f"{vid}.glb.z")
        shutil.copy2(vman_path, DIST_GAME / "models" / "vehicles" / "manifest.json")
        shutil.copy2(GAME / "play-6b56fdb14c.pak", DIST_GAME / "play-6b56fdb14c.pak")
        shutil.copy2(GAME / "start-e609d39bff.pak", DIST_GAME / "start-e609d39bff.pak")
        print("Synced all assets into dist/kanpur-game/!", flush=True)

finally:
    vite.terminate()
    try:
        vite.wait(timeout=5)
    except Exception:
        vite.kill()
