import json, struct, zlib
from pathlib import Path

p = Path(r"d:\download\gully-rush-coimbatore\kanpur-game-main\models\people\bunty.glb.z")
raw = p.read_bytes()
print("Compressed size:", len(raw), "magic:", raw[:4])
try:
    glb = zlib.decompress(raw)
except Exception as e:
    print("zlib failed:", e)
    import gzip
    glb = gzip.decompress(raw)
print("GLB size:", len(glb), "header:", glb[:12])
magic, version, length = struct.unpack("<III", glb[:12])
chunk_len, chunk_type = struct.unpack("<II", glb[12:20])
gltf = json.loads(glb[20:20+chunk_len].decode("utf-8"))
bin_start = 20 + chunk_len
bin_len, bin_type = struct.unpack("<II", glb[bin_start:bin_start+8])
bin_data = glb[bin_start+8:bin_start+8+bin_len]

print("\n=== MESHES ===")
for i, m in enumerate(gltf.get("meshes", [])):
    prims = [(pr.get("material"), pr.get("attributes")) for pr in m.get("primitives", [])]
    print(f"  {i}: {m.get('name')} -> prims={len(prims)} mat={[p[0] for p in prims]}")

print("\n=== MATERIALS ===")
for i, mat in enumerate(gltf.get("materials", [])):
    pbr = mat.get("pbrMetallicRoughness", {})
    print(f"  {i}: {mat.get('name')} baseColorTex={pbr.get('baseColorTexture')} factor={pbr.get('baseColorFactor')} normalTex={mat.get('normalTexture')} mrTex={pbr.get('metallicRoughnessTexture')}")

print("\n=== TEXTURES ===")
for i, t in enumerate(gltf.get("textures", [])):
    print(f"  {i}: source={t.get('source')} sampler={t.get('sampler')}")

out_dir = Path(r"d:\download\gully-rush-coimbatore\scripts\bunty_inspect")
out_dir.mkdir(parents=True, exist_ok=True)
print("\n=== IMAGES ===")
for i, img in enumerate(gltf.get("images", [])):
    bv_idx = img.get("bufferView")
    bv = gltf["bufferViews"][bv_idx]
    offset = bv.get("byteOffset", 0)
    data = bin_data[offset:offset + bv["byteLength"]]
    mime = img.get("mimeType", "")
    ext = ".png" if "png" in mime else ".webp" if "webp" in mime else ".jpg"
    name = img.get("name") or f"img_{i}"
    out_file = out_dir / f"{i}_{name}{ext}"
    out_file.write_bytes(data)
    print(f"  {i}: {name} ({mime}) -> {len(data)//1024} KB saved to {out_file.name}")

(out_dir / "bunty_gltf.json").write_text(json.dumps(gltf, indent=2), encoding="utf-8")
(out_dir / "bunty.glb").write_bytes(glb)
print("\nSaved bunty.glb & bunty_gltf.json!")
