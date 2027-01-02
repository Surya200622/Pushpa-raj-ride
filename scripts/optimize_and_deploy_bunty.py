import gzip
import io
import json
import struct
from pathlib import Path
from PIL import Image

OUT = Path(r"d:\download\gully-rush-coimbatore\scripts\bunty_inspect")
SRC = OUT / "bunty_pushpa_new.glb"
DST_GAME = Path(r"d:\download\gully-rush-coimbatore\kanpur-game-main\models\people\bunty.glb.z")
DST_DIST = Path(r"d:\download\gully-rush-coimbatore\dist\kanpur-game\models\people\bunty.glb.z")

glb = SRC.read_bytes()
json_len, _ = struct.unpack("<II", glb[12:20])
gltf = json.loads(glb[20:20+json_len].decode("utf-8"))
bin_start = 20 + json_len
bin_len, _ = struct.unpack("<II", glb[bin_start:bin_start+8])
orig_bin = glb[bin_start+8:bin_start+8+bin_len]

# Build image_bv -> image_idx map
bv_to_img = {im["bufferView"]: i for i, im in enumerate(gltf.get("images", [])) if "bufferView" in im}

# Convert every embedded PNG image to crisp WebP (preserving RGBA alpha & capping huge flat maps at 1024px)
converted_bytes = {}
png_saved = 0
for img_idx, im in enumerate(gltf.get("images", [])):
    if im.get("mimeType") != "image/png":
        continue
    bv = gltf["bufferViews"][im["bufferView"]]
    off = bv.get("byteOffset", 0)
    raw = orig_bin[off:off+bv["byteLength"]]
    pil = Image.open(io.BytesIO(raw))
    has_alpha = pil.mode in ("RGBA", "LA") or ("transparency" in pil.info)
    pil = pil.convert("RGBA" if has_alpha else "RGB")
    # Cap giant procedural fabric/normal maps cleanly at 1024px for smooth game VRAM & instant load
    if max(pil.size) > 1024:
        pil.thumbnail((1024, 1024), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    pil.save(buf, format="WEBP", quality=86, method=5)
    wb = buf.getvalue()
    converted_bytes[img_idx] = wb
    im["mimeType"] = "image/webp"
    png_saved += len(raw) - len(wb)

# Update every texture referencing a converted image to use EXT_texture_webp extension (matching original bunty.glb!)
ext_used = set(gltf.get("extensionsUsed", []))
ext_used.add("EXT_texture_webp")
gltf["extensionsUsed"] = sorted(ext_used)
for tex in gltf.get("textures", []):
    src_idx = tex.get("source")
    if src_idx is not None and src_idx in converted_bytes:
        tex.pop("source", None)
        tex.setdefault("extensions", {})["EXT_texture_webp"] = {"source": src_idx}

# Rebuild BIN buffer cleanly with 4-byte alignment
new_bin = bytearray()
for bv_idx, bv in enumerate(gltf["bufferViews"]):
    if bv_idx in bv_to_img and bv_to_img[bv_idx] in converted_bytes:
        chunk = converted_bytes[bv_to_img[bv_idx]]
    else:
        off = bv.get("byteOffset", 0)
        chunk = orig_bin[off:off+bv["byteLength"]]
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
out_glb = (
    struct.pack("<III", 0x46546C67, 2, total_out)
    + struct.pack("<II", len(json_bytes), 0x4E4F534A)
    + json_bytes
    + struct.pack("<II", len(new_bin), 0x004E4942)
    + bytes(new_bin)
)

opt_path = OUT / "bunty_pushpa_opt.glb"
opt_path.write_bytes(out_glb)
gz = gzip.compress(out_glb, compresslevel=6)

DST_GAME.write_bytes(gz)
if DST_DIST.parent.exists():
    DST_DIST.write_bytes(gz)

print(f"Converted {len(converted_bytes)} PNGs -> WebP (saved {png_saved / 1024 / 1024:.2f} MB raw!)")
print(f"Final GLB: raw={len(out_glb)/1024/1024:.2f} MB, gz={len(gz)/1024/1024:.2f} MB")
print("Deployed:", DST_GAME)
print("Deployed:", DST_DIST)
