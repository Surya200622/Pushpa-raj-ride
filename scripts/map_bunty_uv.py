import json, struct
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

out_dir = Path(r"d:\download\gully-rush-coimbatore\scripts\bunty_inspect")
glb = (out_dir / "bunty.glb").read_bytes()
chunk_len, _ = struct.unpack("<II", glb[12:20])
gltf = json.loads(glb[20:20+chunk_len].decode("utf-8"))
bin_start = 20 + chunk_len
bin_data = glb[bin_start+8:]

def read_accessor(idx):
    acc = gltf["accessors"][idx]
    bv = gltf["bufferViews"][acc["bufferView"]]
    offset = bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
    count = acc["count"]
    ctype = acc["componentType"]
    tmap = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}
    ncomp = tmap[acc["type"]]
    dt = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}[ctype]
    stride = bv.get("byteStride", 0)
    itemsize = np.dtype(dt).itemsize * ncomp
    if stride and stride != itemsize:
        raw = np.frombuffer(bin_data, dtype=np.uint8, count=stride * count, offset=offset)
        raw = raw.reshape(count, stride)[:, :itemsize].copy()
        return raw.view(dt).reshape(count, ncomp)
    arr = np.frombuffer(bin_data, dtype=dt, count=count * ncomp, offset=offset)
    return arr.reshape(count, ncomp) if ncomp > 1 else arr

# Mesh 0 is bunty_LOD0_cloth
prim = gltf["meshes"][0]["primitives"][0]
pos = read_accessor(prim["attributes"]["POSITION"])
uv = read_accessor(prim["attributes"]["TEXCOORD_0"])
indices = read_accessor(prim["indices"]).reshape(-1, 3)

print("LOD0_cloth verts:", len(pos), "tris:", len(indices))
print("Y range (height):", pos[:, 1].min(), "to", pos[:, 1].max())
print("Z range (front=-Z / back=+Z):", pos[:, 2].min(), "to", pos[:, 2].max())
print("X range:", pos[:, 0].min(), "to", pos[:, 0].max())
print("UV range:", uv.min(axis=0), "to", uv.max(axis=0))

# Also inspect all mesh Y/Z ranges so we know where waist/belt/chest/knees/shoes are!
for mi, m in enumerate(gltf["meshes"]):
    p0 = m["primitives"][0]
    pp = read_accessor(p0["attributes"]["POSITION"])
    print(f"Mesh {mi} ({m['name']}): Y=[{pp[:,1].min():.3f}, {pp[:,1].max():.3f}] Z=[{pp[:,2].min():.3f}, {pp[:,2].max():.3f}]")

# Render diagnostic UV map at 1024x1024 showing:
# - Red channel: Front (-Z) vs Blue channel: Back (+Z)
# - Green horizontal bands at key heights (waist!)
W, H = 1024, 1024
cloth = Image.open(out_dir / "1_cloth.png").convert("RGB").resize((W, H))
diag = cloth.copy()
draw = ImageDraw.Draw(diag, "RGBA")

# Find exact waist height by checking where jeans meet shirt in UV
for tri in indices:
    pts = []
    for vi in tri:
        u, v = float(uv[vi, 0]), float(uv[vi, 1])
        pts.append((u * W, v * H))
    yc = float(pos[tri, 1].mean())
    zc = float(pos[tri, 2].mean())
    xc = float(pos[tri, 0].mean())
    # Front is -Z (red tint), Back is +Z (blue tint)
    if abs(xc) > 0.28 and yc > 0.9:
        col = (255, 220, 0, 90)  # sleeves yellow
    elif yc < 0.14:
        col = (200, 0, 255, 90)  # shoes purple
    elif 0.93 <= yc <= 1.03:
        col = (0, 255, 100, 170)  # EXACT WAIST / BELT ZONE green!
    elif zc < 0:
        col = (255, 60, 60, 75)   # front red
    else:
        col = (60, 120, 255, 75)  # back blue
    draw.polygon(pts, fill=col)

diag.save(out_dir / "uv_diag.png")

# Print exact UV bounds of key body zones!
def zone_uv(name, mask):
    zuv = uv[mask]
    if len(zuv) == 0:
        print(f"  {name}: EMPTY")
        return
    u0, v0 = zuv.min(axis=0)
    u1, v1 = zuv.max(axis=0)
    print(f"  {name} (n={len(zuv)}): U=[{u0:.3f},{u1:.3f}] V=[{v0:.3f},{v1:.3f}] -> px X=[{int(u0*2048)},{int(u1*2048)}] Y=[{int(v0*2048)},{int(v1*2048)}]")

print("\n=== EXACT UV BOUNDS (2048x2048 pixel coords) ===")
torso_mask = (np.abs(pos[:, 0]) < 0.23) & (pos[:, 1] >= 0.90) & (pos[:, 1] <= 1.56)
zone_uv("TORSO FRONT (-Z)", torso_mask & (pos[:, 2] < 0))
zone_uv("TORSO BACK  (+Z)", torso_mask & (pos[:, 2] >= 0))
zone_uv("WAIST BELT BAND (0.94..1.01) FRONT", (np.abs(pos[:, 0]) < 0.22) & (pos[:, 1] >= 0.94) & (pos[:, 1] <= 1.01) & (pos[:, 2] < 0))
zone_uv("WAIST BELT BAND (0.94..1.01) BACK", (np.abs(pos[:, 0]) < 0.22) & (pos[:, 1] >= 0.94) & (pos[:, 1] <= 1.01) & (pos[:, 2] >= 0))
zone_uv("SLEEVE LEFT  (x<-0.25)", (pos[:, 0] < -0.25) & (pos[:, 1] > 1.0))
zone_uv("SLEEVE RIGHT (x>+0.25)", (pos[:, 0] > 0.25) & (pos[:, 1] > 1.0))
zone_uv("PANTS (0.14..0.95)", (pos[:, 1] >= 0.14) & (pos[:, 1] < 0.95))
zone_uv("PANTS TOP/WAIST (0.85..0.97)", (pos[:, 1] >= 0.85) & (pos[:, 1] < 0.97) & (np.abs(pos[:, 0]) < 0.22))
zone_uv("SHOES (<0.14)", pos[:, 1] < 0.14)
