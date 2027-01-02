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

def load_tex(fname):
    return np.array(Image.open(out_dir / fname).convert("RGB"), dtype=np.uint8)

def render_views(cloth_tex_path, save_path, ruler=True):
    cloth_tex = np.array(Image.open(cloth_tex_path).convert("RGB"), dtype=np.uint8)
    skin_tex = load_tex("3_skin.webp")
    hair_tex = load_tex("5_hair.webp")

    # Collect LOD0 meshes: 0=cloth, 2=hair, 3=skin
    parts = [
        (0, cloth_tex),
        (3, skin_tex),
        (2, hair_tex),
    ]
    W, H = 480, 720
    views = [("FRONT (-Z)", 0), ("BACK (+Z)", np.pi), ("LEFT (-X)", np.pi/2), ("RIGHT (+X)", -np.pi/2)]
    sheet = Image.new("RGB", (W * 4, H), (28, 32, 38))

    for vi, (label, yaw) in enumerate(views):
        img = np.full((H, W, 3), [32, 36, 42], dtype=np.uint8)
        zbuf = np.full((H, W), -1e9, dtype=np.float32)
        cy, sy = np.cos(yaw), np.sin(yaw)

        for mi, tex in parts:
            prim = gltf["meshes"][mi]["primitives"][0]
            pos = read_accessor(prim["attributes"]["POSITION"])
            uv = read_accessor(prim["attributes"]["TEXCOORD_0"])
            nrm = read_accessor(prim["attributes"]["NORMAL"])
            tris = read_accessor(prim["indices"]).reshape(-1, 3)
            th, tw = tex.shape[:2]

            # Rotate around Y. Front is -Z -> view looking from -Z means smaller Z is closer to camera
            rx = pos[:, 0] * cy + pos[:, 2] * sy
            rz = -pos[:, 0] * sy + pos[:, 2] * cy
            ry = pos[:, 1]
            # Depth: larger depth = closer to camera (for front yaw=0, -rz is closer)
            depth = -rz
            # Screen projection
            sx = (rx * 380 + W / 2).astype(np.float32)
            sy_p = (H - 35 - ry * 385).astype(np.float32)

            nx = nrm[:, 0] * cy + nrm[:, 2] * sy
            nz = -nrm[:, 0] * sy + nrm[:, 2] * cy
            ny = nrm[:, 1]

            # Simple per-triangle rasterization using bounding boxes + barycentric coords
            for a, b, c in tris:
                xa, xb, xc = sx[a], sx[b], sx[c]
                ya, yb, yc = sy_p[a], sy_p[b], sy_p[c]
                x0 = max(0, int(min(xa, xb, xc)))
                x1 = min(W - 1, int(max(xa, xb, xc)) + 1)
                y0 = max(0, int(min(ya, yb, yc)))
                y1 = min(H - 1, int(max(ya, yb, yc)) + 1)
                if x1 < x0 or y1 < y0:
                    continue
                denom = (yb - yc) * (xa - xc) + (xc - xb) * (ya - yc)
                if abs(denom) < 1e-5:
                    continue
                if denom > 0 and mi == 0:
                    pass  # draw both sides just in case
                xs = np.arange(x0, x1 + 1, dtype=np.float32)[None, :]
                ys = np.arange(y0, y1 + 1, dtype=np.float32)[:, None]
                w0 = ((yb - yc) * (xs - xc) + (xc - xb) * (ys - yc)) / denom
                w1 = ((yc - ya) * (xs - xc) + (xa - xc) * (ys - yc)) / denom
                w2 = 1.0 - w0 - w1
                inside = (w0 >= -0.001) & (w1 >= -0.001) & (w2 >= -0.001)
                if not np.any(inside):
                    continue
                zz = w0 * depth[a] + w1 * depth[b] + w2 * depth[c]
                zb = zbuf[y0:y1+1, x0:x1+1]
                upd = inside & (zz > zb)
                if not np.any(upd):
                    continue
                uu = w0[upd] * uv[a, 0] + w1[upd] * uv[b, 0] + w2[upd] * uv[c, 0]
                vv = w0[upd] * uv[a, 1] + w1[upd] * uv[b, 1] + w2[upd] * uv[c, 1]
                tx = np.clip((uu * tw).astype(np.int32), 0, tw - 1)
                ty = np.clip((vv * th).astype(np.int32), 0, th - 1)
                col = tex[ty, tx].astype(np.float32)
                # Subtle lambert lighting so folds/curves pop
                lnx = w0[upd] * nx[a] + w1[upd] * nx[b] + w2[upd] * nx[c]
                lny = w0[upd] * ny[a] + w1[upd] * ny[b] + w2[upd] * ny[c]
                lnz = w0[upd] * nz[a] + w1[upd] * nz[b] + w2[upd] * nz[c]
                l = np.clip(0.58 + 0.45 * np.abs(lnz) + 0.16 * lny + 0.12 * lnx, 0.35, 1.15)
                col = np.clip(col * l[:, None], 0, 255).astype(np.uint8)
                sub = img[y0:y1+1, x0:x1+1]
                sub[upd] = col
                zb[upd] = zz[upd]

        panel = Image.fromarray(img)
        draw = ImageDraw.Draw(panel)
        draw.text((12, 10), label, fill=(255, 220, 120))
        if ruler:
            for ym in [0.80, 0.85, 0.90, 0.95, 1.00, 1.05, 1.15, 1.25, 1.35, 1.45]:
                py = int(H - 35 - ym * 385)
                col = (0, 255, 100) if abs(ym - 0.95) < 0.01 or abs(ym - 1.00) < 0.01 else (120, 180, 255)
                draw.line([(0, py), (W, py)], fill=col, width=1)
                draw.text((6, py - 12), f"{ym:.2f}m", fill=col)
        sheet.paste(panel, (vi * W, 0))

    sheet.save(save_path)
    print("Saved preview:", save_path)

if __name__ == "__main__":
    import sys
    tex_in = sys.argv[1] if len(sys.argv) > 1 else str(out_dir / "1_cloth.png")
    out_p = sys.argv[2] if len(sys.argv) > 2 else str(out_dir / "preview_before.png")
    ruler = (sys.argv[3] != "0") if len(sys.argv) > 3 else True
    render_views(tex_in, out_p, ruler)
