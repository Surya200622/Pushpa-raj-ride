import json, struct, io
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

def render_glb(glb_path, out_full, out_head):
    glb = Path(glb_path).read_bytes()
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

    def get_img(idx):
        bv = gltf["bufferViews"][gltf["images"][idx]["bufferView"]]
        off = bv.get("byteOffset", 0)
        return np.array(Image.open(io.BytesIO(bin_data[off:off+bv["byteLength"]])).convert("RGBA"))

    cloth_tex = get_img(1)
    skin_tex = get_img(3)
    hair_tex = get_img(5)

    def render_mode(save_path, scale, y_base, W=480, H=720, draw_hair_alpha=True):
        views = [("FRONT", 0), ("BACK", np.pi), ("LEFT", np.pi/2), ("RIGHT", -np.pi/2)]
        sheet = Image.new("RGB", (W * 4, H), (26, 30, 36))
        parts = [(0, cloth_tex, False), (3, skin_tex, False), (2, hair_tex, draw_hair_alpha)]

        for vi, (label, yaw) in enumerate(views):
            img = np.full((H, W, 3), [30, 34, 42], dtype=np.uint8)
            zbuf = np.full((H, W), -1e9, dtype=np.float32)
            cy, sy = np.cos(yaw), np.sin(yaw)

            for mi, tex, use_alpha in parts:
                prim = gltf["meshes"][mi]["primitives"][0]
                pos = read_acc(prim["attributes"]["POSITION"])
                uv = read_acc(prim["attributes"]["TEXCOORD_0"])
                nrm = read_acc(prim["attributes"]["NORMAL"])
                tris = read_acc(prim["indices"]).reshape(-1, 3)
                th, tw = tex.shape[:2]

                rx = pos[:, 0] * cy + pos[:, 2] * sy
                rz = -pos[:, 0] * sy + pos[:, 2] * cy
                ry = pos[:, 1]
                depth = -rz
                sx = (rx * scale + W / 2).astype(np.float32)
                sy_p = (H / 2 - (ry - y_base) * scale).astype(np.float32)
                nx = nrm[:, 0] * cy + nrm[:, 2] * sy
                nz = -nrm[:, 0] * sy + nrm[:, 2] * cy
                ny = nrm[:, 1]

                for a, b, c in tris:
                    xa, xb, xc = sx[a], sx[b], sx[c]
                    ya, yb, yc = sy_p[a], sy_p[b], sy_p[c]
                    x0 = max(0, int(min(xa, xb, xc)))
                    x1 = min(W - 1, int(max(xa, xb, xc)) + 1)
                    y0 = max(0, int(min(ya, yb, yc)))
                    y1 = min(H - 1, int(max(ya, yb, yc)) + 1)
                    if x1 < x0 or y1 < y0: continue
                    denom = (yb - yc) * (xa - xc) + (xc - xb) * (ya - yc)
                    if abs(denom) < 1e-5: continue
                    xs = np.arange(x0, x1 + 1, dtype=np.float32)[None, :]
                    ys = np.arange(y0, y1 + 1, dtype=np.float32)[:, None]
                    w0 = ((yb - yc) * (xs - xc) + (xc - xb) * (ys - yc)) / denom
                    w1 = ((yc - ya) * (xs - xc) + (xa - xc) * (ys - yc)) / denom
                    w2 = 1.0 - w0 - w1
                    inside = (w0 >= -0.001) & (w1 >= -0.001) & (w2 >= -0.001)
                    if not np.any(inside): continue
                    zz = w0 * depth[a] + w1 * depth[b] + w2 * depth[c]
                    zb = zbuf[y0:y1+1, x0:x1+1]
                    upd = inside & (zz > zb)
                    if not np.any(upd): continue
                    uu = w0[upd] * uv[a, 0] + w1[upd] * uv[b, 0] + w2[upd] * uv[c, 0]
                    vv = w0[upd] * uv[a, 1] + w1[upd] * uv[b, 1] + w2[upd] * uv[c, 1]
                    tx = np.clip((uu * tw).astype(np.int32), 0, tw - 1)
                    ty = np.clip((vv * th).astype(np.int32), 0, th - 1)
                    rgba = tex[ty, tx].astype(np.float32)
                    lnx = w0[upd] * nx[a] + w1[upd] * nx[b] + w2[upd] * nx[c]
                    lny = w0[upd] * ny[a] + w1[upd] * ny[b] + w2[upd] * ny[c]
                    lnz = w0[upd] * nz[a] + w1[upd] * nz[b] + w2[upd] * nz[c]
                    lit = np.clip(0.55 + 0.45 * np.abs(lnz) + 0.16 * lny + 0.12 * lnx, 0.36, 1.15)
                    rgb = np.clip(rgba[:, :3] * lit[:, None], 0, 255)
                    sub = img[y0:y1+1, x0:x1+1]
                    if use_alpha:
                        al = (rgba[:, 3] / 255.0)[:, None]
                        keep = rgba[:, 3] > 60
                        if np.any(keep):
                            dst = sub[upd].astype(np.float32)
                            blended = np.where(keep[:, None], rgb * al + dst * (1.0 - al), dst)
                            sub[upd] = np.clip(blended, 0, 255).astype(np.uint8)
                            # Only update zbuf for solid hair strands
                            zb_u = zb[upd]
                            zb[upd] = np.where(keep, zz[upd], zb_u)
                    else:
                        sub[upd] = rgb.astype(np.uint8)
                        zb[upd] = zz[upd]

            panel = Image.fromarray(img)
            ImageDraw.Draw(panel).text((12, 10), label, fill=(255, 220, 120))
            sheet.paste(panel, (vi * W, 0))
        sheet.save(save_path)
        print("Saved:", save_path)

    render_mode(out_full, scale=380, y_base=0.86, W=480, H=720)
    render_mode(out_head, scale=1480, y_base=1.555, W=460, H=520)

if __name__ == "__main__":
    OUT = Path(r"d:\download\gully-rush-coimbatore\scripts\bunty_inspect")
    render_glb(OUT / "bunty_pushpa_scratch.glb", OUT / "preview_scratch.png", OUT / "preview_head.png")
