import json, struct, gzip
from pathlib import Path

OUT = Path(r"d:\download\gully-rush-coimbatore\scripts\bunty_inspect")
SRC_GLB = OUT / "bunty.glb"
DST_GLB_Z = Path(r"d:\download\gully-rush-coimbatore\kanpur-game-main\models\people\bunty.glb.z")
DIST_GLB_Z = Path(r"d:\download\gully-rush-coimbatore\dist\kanpur-game\models\people\bunty.glb.z")

# Read original GLB cleanly (preserve ALL meshes, skeletons, weights, morphs, skin, hair, eyes 100% untouched!)
glb = SRC_GLB.read_bytes()
magic, version, total_len = struct.unpack("<III", glb[:12])
json_len, json_type = struct.unpack("<II", glb[12:20])
gltf = json.loads(glb[20:20+json_len].decode("utf-8"))
bin_start = 20 + json_len
bin_len, bin_type = struct.unpack("<II", glb[bin_start:bin_start+8])
orig_bin = glb[bin_start+8:bin_start+8+bin_len]

# Image replacements (only material 0: bunty_cloth!)
replacements = {
    0: (OUT / "cloth_pushpa_green_n.webp").read_bytes(),  # cloth_n
    1: (OUT / "cloth_pushpa_green.webp").read_bytes(),    # cloth albedo
    2: (OUT / "cloth_pushpa_green_r.webp").read_bytes(),  # cloth_r (metallic/roughness)
}

# Rebuild BIN buffer safely: copy every bufferView sequentially with 4-byte alignment
new_bin = bytearray()
for bv_idx, bv in enumerate(gltf["bufferViews"]):
    # Check if this bufferView belongs to one of our replaced images
    replaced_data = None
    for img_idx, new_bytes in replacements.items():
        if gltf["images"][img_idx].get("bufferView") == bv_idx:
            replaced_data = new_bytes
            print(f"Replacing image {img_idx} ({gltf['images'][img_idx].get('name')}) -> {len(new_bytes)//1024} KB (was {bv['byteLength']//1024} KB)")
            break

    if replaced_data is not None:
        chunk = replaced_data
    else:
        off = bv.get("byteOffset", 0)
        chunk = orig_bin[off:off + bv["byteLength"]]

    # 4-byte align
    pad = (4 - (len(new_bin) % 4)) % 4
    if pad:
        new_bin.extend(b"\x00" * pad)
    bv["byteOffset"] = len(new_bin)
    bv["byteLength"] = len(chunk)
    new_bin.extend(chunk)

# Final 4-byte pad on BIN chunk
bin_pad = (4 - (len(new_bin) % 4)) % 4
if bin_pad:
    new_bin.extend(b"\x00" * bin_pad)

gltf["buffers"][0]["byteLength"] = len(new_bin)

# Encode JSON chunk (4-byte space-padded per glTF 2.0 spec)
json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
json_pad = (4 - (len(json_bytes) % 4)) % 4
if json_pad:
    json_bytes += b" " * json_pad

total_out = 12 + 8 + len(json_bytes) + 8 + len(new_bin)
header = struct.pack("<III", 0x46546C67, 2, total_out)
j_hdr = struct.pack("<II", len(json_bytes), 0x4E4F534A)
b_hdr = struct.pack("<II", len(new_bin), 0x004E4942)
out_glb = header + j_hdr + json_bytes + b_hdr + bytes(new_bin)

# Backup original bunty.glb.z once if not already backed up!
backup = OUT / "bunty_orig_backup.glb.z"
if not backup.exists() and DST_GLB_Z.exists():
    backup.write_bytes(DST_GLB_Z.read_bytes())
    print("Saved original backup:", backup)

# Gzip compress and write to BOTH kanpur-game-main and dist/kanpur-game
compressed = gzip.compress(out_glb, compresslevel=6)
DST_GLB_Z.write_bytes(compressed)
if DIST_GLB_Z.parent.exists():
    DIST_GLB_Z.write_bytes(compressed)
print(f"Repacked bunty.glb.z: raw={len(out_glb)//1024} KB, gz={len(compressed)//1024} KB")
print("Updated:", DST_GLB_Z)
print("Updated:", DIST_GLB_Z)
