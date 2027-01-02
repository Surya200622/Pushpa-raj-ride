import json, struct
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

UP = Path(r"C:\Users\Classic\.gemini\antigravity\brain\6d21bfc2-4b5e-41fd-a7e0-627d52997da6\.user_uploaded")
OUT = Path(r"d:\download\gully-rush-coimbatore\scripts\bunty_inspect")

hb = Image.open(UP / "media_1798823967511_fea76de6.jpg")
print("hair_beard upload:", hb.size, hb.mode)

# Save UV overlay for hair (mesh 2) and head skin (mesh 3, shell 0)
glb = (OUT / "bunty.glb").read_bytes()
json_len, _ = struct.unpack("<II", glb[12:20])
gltf = json.loads(glb[20:20+json_len].decode("utf-8"))
bin_data = glb[20 + json_len + 8:]

def read_acc(idx):
    acc = gltf["accessors"][idx]
    bv = gltf["bufferViews"][acc["bufferView"]]
    off = bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
    ncomp = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}[acc["type"]]
    dt = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}[acc["componentType"]]
    stride = bv.get("byteStride", 0)
    itemsize = np.dtype(dt).itemsize * ncomp
    if stride and stride != itemsize:
        raw = np.frombuffer(bin_data, dtype=np.uint8, count=stride * acc["count"], offset=off)
        return raw.reshape(acc["count"], stride)[:, :itemsize].copy().view(dt).reshape(acc["count"], ncomp)
    arr = np.frombuffer(bin_data, dtype=dt, count=count if False else acc["count"]*ncomp, offset=off)
    return arr.reshape(acc["count"], ncomp) if ncomp > 1 else arr

# Check hair UV vs 3D position bounds
p_h = read_acc(gltf["meshes"][2]["primitives"][0]["attributes"]["POSITION"])
uv_h = read_acc(gltf["meshes"][2]["primitives"][0]["attributes"]["TEXCOORD_0"])
t_h = read_acc(gltf["meshes"][2]["primitives"][0]["indices"]).reshape(-1, 3)

hair_img = Image.open(OUT / "5_hair.webp").convert("RGBA").resize((1024, 1024))
bg = Image.new("RGBA", (1024, 1024), (40, 44, 52, 255))
bg.alpha_composite(hair_img)
d = ImageDraw.Draw(bg, "RGBA")
for a, b, c in t_h:
    yc = p_h[[a,b,c], 1].mean()
    zc = p_h[[a,b,c], 2].mean()
    pts = [(float(uv_h[v,0])*1024, float(uv_h[v,1])*1024) for v in (a,b,c)]
    if uv_h[[a,b,c], 0].mean() > 0.56:
        col = (0, 255, 255, 90)  # eyelashes
    elif yc < 1.56 and zc < -0.02 and uv_h[[a,b,c], 0].mean() > 0.18 and 0.25 < uv_h[[a,b,c], 1].mean() < 0.74:
        col = (255, 80, 0, 90)   # beard
    else:
        col = (80, 255, 80, 75)  # hair
    d.polygon(pts, fill=col)
bg.save(OUT / "hair_uv_diag.png")

# Check skin head bounds for beard/hair projection
p_s = read_acc(gltf["meshes"][3]["primitives"][0]["attributes"]["POSITION"])
print("SKIN HEAD: X=", p_s[p_s[:,1]>1.45,0].min(), p_s[p_s[:,1]>1.45,0].max(),
      "Y=", p_s[p_s[:,1]>1.45,1].min(), p_s[p_s[:,1]>1.45,1].max(),
      "Z=", p_s[p_s[:,1]>1.45,2].min(), p_s[p_s[:,1]>1.45,2].max())
print("HAIR MESH: X=", p_h[:,0].min(), p_h[:,0].max(), "Y=", p_h[:,1].min(), p_h[:,1].max(), "Z=", p_h[:,2].min(), p_h[:,2].max())
print("Saved hair_uv_diag.png")
