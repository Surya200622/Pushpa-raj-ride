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
    ncomp = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}[acc["type"]]
    dt = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}[ctype]
    stride = bv.get("byteStride", 0)
    itemsize = np.dtype(dt).itemsize * ncomp
    if stride and stride != itemsize:
        raw = np.frombuffer(bin_data, dtype=np.uint8, count=stride * count, offset=offset)
        raw = raw.reshape(count, stride)[:, :itemsize].copy()
        return raw.view(dt).reshape(count, ncomp)
    arr = np.frombuffer(bin_data, dtype=dt, count=count * ncomp, offset=offset)
    return arr.reshape(count, ncomp) if ncomp > 1 else arr

cloth_img = np.array(Image.open(out_dir / "1_cloth.png").convert("RGB"))
prim = gltf["meshes"][0]["primitives"][0]
pos = read_accessor(prim["attributes"]["POSITION"])
uv = read_accessor(prim["attributes"]["TEXCOORD_0"])
nrm = read_accessor(prim["attributes"]["NORMAL"])
tris = read_accessor(prim["indices"]).reshape(-1, 3)

# Sample original cloth color at each triangle centroid to classify:
# hood/torso/sleeve/pants/shoes/cap
h_img, w_img = cloth_img.shape[:2]
tc = uv[tris].mean(axis=1)
px = np.clip((tc[:, 0] * w_img).astype(int), 0, w_img - 1)
py = np.clip((tc[:, 1] * h_img).astype(int), 0, h_img - 1)
pc = pos[tris].mean(axis=1)

# Print Y distribution of every major UV region!
def stats(label, mask):
    if not np.any(mask):
        print(label, "EMPTY"); return
    p = pc[mask]
    u = tc[mask]
    print(f"{label:22s} n={mask.sum():4d}  X=[{p[:,0].min():+.2f},{p[:,0].max():+.2f}]  Y=[{p[:,1].min():.3f},{p[:,1].max():.3f}]  Z=[{p[:,2].min():+.2f},{p[:,2].max():+.2f}]  pxX=[{int(u[:,0].min()*2048)},{int(u[:,0].max()*2048)}] pxY=[{int(u[:,1].min()*2048)},{int(u[:,1].max()*2048)}]")

# Coarse UV regions from 1_cloth.png
stats("TOP_LEFT_JEANS", (tc[:,0] < 0.30) & (tc[:,1] < 0.43))
stats("TOP_RIGHT_JEANS", (tc[:,0] > 0.70) & (tc[:,1] < 0.43))
stats("MID_LEFT_SLEEVE", (tc[:,0] < 0.31) & (tc[:,1] >= 0.43) & (tc[:,1] < 0.85))
stats("MID_RIGHT_SLEEVE", (tc[:,0] > 0.69) & (tc[:,1] >= 0.43) & (tc[:,1] < 0.85))
stats("CENTER_TOP_HALF", (tc[:,0] >= 0.30) & (tc[:,0] <= 0.70) & (tc[:,1] < 0.42))
stats("CENTER_BOT_HALF", (tc[:,0] >= 0.30) & (tc[:,0] <= 0.70) & (tc[:,1] >= 0.42) & (tc[:,1] < 0.83))
stats("HOOD_OR_BOTTOM", (tc[:,0] >= 0.25) & (tc[:,0] <= 0.75) & (tc[:,1] >= 0.83))
stats("BOT_LEFT_CAP", (tc[:,0] < 0.22) & (tc[:,1] >= 0.83))
stats("BOT_RIGHT_CAP", (tc[:,0] > 0.78) & (tc[:,1] >= 0.83))

# Also find exact Y seam between jeans and hoodie!
jeans_mask = ((tc[:,0] < 0.30) | (tc[:,0] > 0.70)) & (tc[:,1] < 0.43)
shirt_mask = (tc[:,0] >= 0.30) & (tc[:,0] <= 0.70) & (tc[:,1] < 0.82)
print(f"\nEXACT JEANS Y max = {pc[jeans_mask,1].max():.3f}, SHIRT Y min = {pc[shirt_mask,1].min():.3f}, SHIRT Y max = {pc[shirt_mask,1].max():.3f}")
# Also check exact Y of torso vertices at z < 0 (front) vs z > 0 (back)
front_torso = shirt_mask & (pc[:, 2] < 0)
back_torso = shirt_mask & (pc[:, 2] >= 0)
print(f"FRONT SHIRT Y=[{pc[front_torso,1].min():.3f},{pc[front_torso,1].max():.3f}] Z=[{pc[front_torso,2].min():.3f},{pc[front_torso,2].max():.3f}]")
print(f"BACK  SHIRT Y=[{pc[back_torso,1].min():.3f},{pc[back_torso,1].max():.3f}] Z=[{pc[back_torso,2].min():.3f},{pc[back_torso,2].max():.3f}]")

# Check skin mesh arm Y/X to see if forearms are already inside skin or cloth
p_skin = read_accessor(gltf["meshes"][3]["primitives"][0]["attributes"]["POSITION"])
print(f"SKIN MESH X=[{p_skin[:,0].min():.3f},{p_skin[:,0].max():.3f}] Y=[{p_skin[:,1].min():.3f},{p_skin[:,1].max():.3f}]")
print("Skin hands X max:", np.abs(p_skin[p_skin[:,1] < 1.35, 0]).min(), "to", np.abs(p_skin[p_skin[:,1] < 1.35, 0]).max())
print("Cloth sleeves |X|:", np.abs(pc[(tc[:,0] < 0.31) & (tc[:,1] >= 0.43) & (tc[:,1] < 0.85), 0]).min(), "to", np.abs(pc[(tc[:,0] < 0.31) & (tc[:,1] >= 0.43) & (tc[:,1] < 0.85), 0]).max())
print("Cloth sleeves Y:", pc[(tc[:,0] < 0.31) & (tc[:,1] >= 0.43) & (tc[:,1] < 0.85), 1].min(), "to", pc[(tc[:,0] < 0.31) & (tc[:,1] >= 0.43) & (tc[:,1] < 0.85), 1].max())

# Check cap vertices!
cap_mask = ((tc[:,0] < 0.22) | (tc[:,0] > 0.78)) & (tc[:,1] >= 0.83)
if cap_mask.any():
    print(f"CAP Y=[{pc[cap_mask,1].min():.3f},{pc[cap_mask,1].max():.3f}]")
