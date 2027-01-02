import json, struct
from pathlib import Path
import numpy as np

OUT = Path(r"d:\download\gully-rush-coimbatore\scripts\bunty_inspect")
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
    arr = np.frombuffer(bin_data, dtype=dt, count=acc["count"] * ncomp, offset=off)
    return arr.reshape(acc["count"], ncomp) if ncomp > 1 else arr

def connected_components(tris):
    max_v = int(tris.max()) + 1
    parent = np.arange(max_v, dtype=np.int32)
    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x
    for a, b, c in tris:
        ra, rb, rc = find(int(a)), find(int(b)), find(int(c))
        if ra != rb: parent[rb] = ra
        ra = find(int(a))
        if ra != rc: parent[rc] = ra
    comps = {}
    for ti, (a, b, c) in enumerate(tris):
        comps.setdefault(find(int(a)), []).append(ti)
    return sorted(comps.values(), key=len, reverse=True)

for mi in [0, 4]:
    m = gltf["meshes"][mi]
    pr = m["primitives"][0]
    pos = read_acc(pr["attributes"]["POSITION"])
    uv = read_acc(pr["attributes"]["TEXCOORD_0"])
    tris = read_acc(pr["indices"]).reshape(-1, 3)
    comps = connected_components(tris)
    print(f"\n=== ALL shells of {m['name']} ===")
    for ci, tlist in enumerate(comps):
        vs = np.unique(tris[tlist])
        p = pos[vs]; u = uv[vs]
        print(f"  {ci:2d}: tris={len(tlist):4d}  Y=[{p[:,1].min():.3f},{p[:,1].max():.3f}]  X=[{p[:,0].min():+.3f},{p[:,0].max():+.3f}]  Z=[{p[:,2].min():+.3f},{p[:,2].max():+.3f}]  U=[{u[:,0].min():.2f},{u[:,0].max():.2f}] V=[{u[:,1].min():.2f},{u[:,1].max():.2f}]")
