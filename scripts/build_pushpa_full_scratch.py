import json, struct, gzip
from pathlib import Path
import numpy as np
import cv2
from PIL import Image, ImageDraw

UP = Path(r"C:\Users\Classic\.gemini\antigravity\brain\6d21bfc2-4b5e-41fd-a7e0-627d52997da6\.user_uploaded")
OUT = Path(r"d:\download\gully-rush-coimbatore\scripts\bunty_inspect")

# Always start from the ORIGINAL untouched bunty.glb!
glb_raw = gzip.decompress((OUT / "bunty_orig_backup.glb.z").read_bytes()) if (OUT / "bunty_orig_backup.glb.z").exists() else (OUT / "bunty.glb").read_bytes()
magic, version, total_len = struct.unpack("<III", glb_raw[:12])
json_len, json_type = struct.unpack("<II", glb_raw[12:20])
gltf = json.loads(glb_raw[20:20+json_len].decode("utf-8"))
bin_start = 20 + json_len
bin_len, bin_type = struct.unpack("<II", glb_raw[bin_start:bin_start+8])
orig_bin = bytearray(glb_raw[bin_start+8:bin_start+8+bin_len])

def get_acc_view(acc_idx):
    acc = gltf["accessors"][acc_idx]
    bv = gltf["bufferViews"][acc["bufferView"]]
    off = bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
    ncomp = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}[acc["type"]]
    dt = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}[acc["componentType"]]
    itemsize = np.dtype(dt).itemsize * ncomp
    count = acc["count"]
    stride = bv.get("byteStride", 0)
    return acc, bv, off, count, ncomp, dt, itemsize, stride

def read_acc(acc_idx):
    acc, bv, off, count, ncomp, dt, itemsize, stride = get_acc_view(acc_idx)
    if stride and stride != itemsize:
        raw = np.frombuffer(orig_bin, dtype=np.uint8, count=stride * count, offset=off)
        return raw.reshape(count, stride)[:, :itemsize].copy().view(dt).reshape(count, ncomp)
    arr = np.frombuffer(orig_bin, dtype=dt, count=count * ncomp, offset=off)
    return (arr.reshape(count, ncomp) if ncomp > 1 else arr).copy()

def write_acc(acc_idx, data):
    acc, bv, off, count, ncomp, dt, itemsize, stride = get_acc_view(acc_idx)
    flat = np.ascontiguousarray(data.astype(dt)).view(np.uint8).reshape(count, itemsize)
    if stride and stride != itemsize:
        for i in range(count):
            orig_bin[off + i*stride : off + i*stride + itemsize] = flat[i]
    else:
        orig_bin[off : off + count * itemsize] = flat.tobytes()
    # Update min/max for POSITION accessors so frustum culling stays exact!
    if "min" in acc and "max" in acc:
        if ncomp > 1:
            acc["min"] = [float(x) for x in data.min(axis=0)]
            acc["max"] = [float(x) for x in data.max(axis=0)]
        else:
            acc["min"] = [float(data.min())]
            acc["max"] = [float(data.max())]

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

def remove_shells_and_sculpt_cloth(mesh_idx, is_lod1=False):
    pr = gltf["meshes"][mesh_idx]["primitives"][0]
    pos = read_acc(pr["attributes"]["POSITION"])
    nrm = read_acc(pr["attributes"]["NORMAL"])
    uv = read_acc(pr["attributes"]["TEXCOORD_0"])
    tris = read_acc(pr["indices"]).reshape(-1, 3)

    comps = connected_components(tris)
    if not is_lod1:
        # DELETE cap (0,10,11,13,18,19), hoodie hood (6,7), dark collar bar (12), drawstrings (14,15,20)
        drop = {0, 6, 7, 10, 11, 12, 13, 14, 15, 18, 19, 20}
        torso_ids = {1}
        pants_ids = {2, 3}
        sleeve_ids = {4, 5}
        shoe_ids = {8, 9, 16, 17}
    else:
        # LOD1 DELETE cap (6,10,11,12,13), hood (5,7), drawstrings (14,17)
        drop = {5, 6, 7, 10, 11, 12, 13, 14, 17}
        torso_ids = {0}
        pants_ids = {1, 2}
        sleeve_ids = {3, 4}
        shoe_ids = {8, 9, 15, 16}

    keep_tris = []
    torso_verts = set()
    pants_verts = set()
    sleeve_verts = set()
    shoe_verts = set()

    for ci, tlist in enumerate(comps):
        if ci in drop:
            continue
        for ti in tlist:
            keep_tris.append(tris[ti])
        vs = np.unique(tris[tlist]).tolist()
        if ci in torso_ids: torso_verts.update(vs)
        elif ci in pants_ids: pants_verts.update(vs)
        elif ci in sleeve_ids: sleeve_verts.update(vs)
        elif ci in shoe_ids: shoe_verts.update(vs)

    keep_tris = np.array(keep_tris, dtype=np.uint16)
    dropped_cnt = len(tris) - len(keep_tris)
    print(f"Mesh {mesh_idx} ({gltf['meshes'][mesh_idx]['name']}): kept {len(keep_tris)} tris, REMOVED {dropped_cnt} old cap/hood/drawstring tris!")

    # --- Sculpt TORSO: tight tucked-in waist + 3D raised belt + 3D golden buckle! ---
    for vi in torso_verts:
        x, y, z = pos[vi]
        # Smooth waist cinch centered at belt (Y=0.965) so tucked shirt sits sharp & athletic!
        cinch = np.exp(-((y - 0.965) / 0.085) ** 2)
        scale_xz = 1.0 - 0.065 * cinch
        # Lower hoodie hem (Y < 0.94) tucked tightly into trousers
        if y < 0.94:
            scale_xz = min(scale_xz, 0.935)
        x *= scale_xz
        z *= scale_xz
        # Slightly raise neckline / smooth shoulders
        # 3D raised leather belt ridge (Y = 0.942..0.988)
        if 0.940 <= y <= 0.990:
            belt_bell = np.sin(np.clip((y - 0.940) / 0.050, 0, 1) * np.pi)
            d_rad = np.hypot(x, z) + 1e-6
            push = 0.0045 * belt_bell
            # Extra 3D raised GOLDEN BELT BUCKLE dead center on front!
            if z < -0.04 and abs(x) <= 0.045:
                push += 0.0075 * belt_bell * (1.0 - 0.25 * (abs(x) / 0.045) ** 2)
            x += (x / d_rad) * push
            z += (z / d_rad) * push
        pos[vi] = [x, y, z]

    # --- Sculpt PANTS: sleek tailored trousers (no baggy jeans sag!) ---
    for vi in pants_verts:
        x, y, z = pos[vi]
        leg_cx = 0.090 if x >= 0 else -0.090
        taper = 0.94 if y > 0.35 else 0.91
        x = leg_cx + (x - leg_cx) * taper
        z = z * (0.95 if y > 0.35 else 0.92)
        pos[vi] = [x, y, z]

    # --- Sculpt SLEEVES: crisp athletic forearm taper ---
    for vi in sleeve_verts:
        x, y, z = pos[vi]
        if abs(x) > 0.34:
            # Slight slimming on bare forearm below short sleeve
            s_t = np.clip((abs(x) - 0.34) / 0.19, 0, 1)
            # Keep wrist position attached to hand!
            n_dir = nrm[vi]
            pull = 0.004 * np.sin(s_t * np.pi)
            pos[vi] = [x - n_dir[0]*pull, y - n_dir[1]*pull, z - n_dir[2]*pull]

    # --- Sculpt SHOES: sleek low-profile leather loafers ---
    for vi in shoe_verts:
        x, y, z = pos[vi]
        # Slightly lower chunky sneaker ankle collar & sleeken toe box
        if y > 0.025:
            y = 0.025 + (y - 0.025) * 0.88
        if z < -0.10:
            z = -0.10 + (z + 0.10) * 0.93
        pos[vi] = [x, y, z]

    write_acc(pr["attributes"]["POSITION"], pos)
    # Replace indices with filtered triangles (update bufferView/accessor count cleanly — pad trailing bytes)
    idx_acc_idx = pr["indices"]
    idx_acc, idx_bv, idx_off, old_cnt, _, _, _, _ = get_acc_view(idx_acc_idx)
    new_flat = np.ascontiguousarray(keep_tris.reshape(-1).astype(np.uint16))
    new_bytes = new_flat.tobytes()
    orig_bin[idx_off : idx_off + old_cnt * 2] = new_bytes + b"\x00" * (old_cnt * 2 - len(new_bytes))
    idx_acc["count"] = int(len(new_flat))
    idx_bv["byteLength"] = int(len(new_bytes))

print("=== STEP 1: Removing old cap, hood, collar bar & drawstrings + sculpting tailored fit ===")
remove_shells_and_sculpt_cloth(0, is_lod1=False)
remove_shells_and_sculpt_cloth(4, is_lod1=True)

# ---------------------------------------------------------
# STEP 2: Sculpt NEW voluminous Pushpa Raj wavy hair & thick full beard (Mesh 2: bunty_LOD0_hair)
# ---------------------------------------------------------
print("\n=== STEP 2: Sculpting voluminous Pushpa Raj curly hair & thick full beard ===")
pr_h = gltf["meshes"][2]["primitives"][0]
pos_h = read_acc(pr_h["attributes"]["POSITION"])
nrm_h = read_acc(pr_h["attributes"]["NORMAL"])
uv_h = read_acc(pr_h["attributes"]["TEXCOORD_0"])
tris_h = read_acc(pr_h["indices"]).reshape(-1, 3)

comps_h = connected_components(tris_h)
hair_shell_ids = {1, 2, 3, 4}   # old flat hair
beard_shell_ids = {0}           # old beard
lash_shell_ids = {5, 6}         # eyelashes (untouched!)

hair_verts = set()
beard_verts = set()
keep_tris_h = []
for ci, tlist in enumerate(comps_h):
    if ci in {7, 8, 9, 10}:
        continue  # drop stray tiny hair flecks
    for ti in tlist:
        keep_tris_h.append(tris_h[ti])
    vs = np.unique(tris_h[tlist]).tolist()
    if ci in hair_shell_ids: hair_verts.update(vs)
    elif ci in beard_shell_ids: beard_verts.update(vs)

# Sculpt FULL VOLUMINOUS ROUNDED WAVY PUSHPA RAJ HAIR (smooth Gaussian dome — zero horns/peaks!)
for vi in hair_verts:
    x, y, z = pos_h[vi]
    nx, ny, nz = nrm_h[vi]
    # Smooth radial distance from skull center (0, 1.585, -0.005)
    dx_h = x
    dy_h = y - 1.585
    dz_h = z + 0.005
    # Smooth rounded dome envelope (zero hard creases!)
    top_bell = np.exp(-((dx_h / 0.078) ** 2 + ((dz_h + 0.015) / 0.095) ** 2)) * np.clip((y - 1.565) / 0.085, 0.0, 1.0)
    # Soft front swept pompadour wave (smooth Gaussian!)
    pomp = np.exp(-((dx_h / 0.068) ** 2 + ((dz_h + 0.070) / 0.055) ** 2)) * np.clip((y - 1.580) / 0.065, 0.0, 1.0)
    # Soft wavy temple/side fullness
    side_bell = np.exp(-((dy_h / 0.065) ** 2 + (dz_h / 0.085) ** 2)) * np.clip((abs(x) - 0.030) / 0.045, 0.0, 1.0)
    # Soft thick wavy back hair flowing slightly down toward collar
    back_bell = np.exp(-((dx_h / 0.078) ** 2 + (dy_h / 0.085) ** 2)) * np.clip((z + 0.010) / 0.080, 0.0, 1.0)
    # Gentle organic curly wave texture relief
    wave = 0.0020 * np.sin(x * 110.0 + y * 55.0) + 0.0016 * np.cos(z * 95.0 - y * 65.0)

    y_up = 0.024 * top_bell + 0.014 * pomp - 0.016 * back_bell * np.clip((1.575 - y) / 0.085, 0.0, 1.0)
    z_out = -0.015 * pomp + 0.013 * back_bell
    x_out = np.sign(x) * (0.011 * side_bell) + 0.005 * pomp
    # Keep inner scalp layers safely outside skin dome with smooth rounded volume
    pos_h[vi] = [
        x + x_out + nx * wave,
        y + y_up + ny * wave * 0.6,
        z + z_out + nz * wave,
    ]

# Sculpt THICK FULL PUSHPA RAJ BEARD & CURLED MUSTACHE (smooth & natural!)
for vi in beard_verts:
    x, y, z = pos_h[vi]
    nx, ny, nz = nrm_h[vi]
    chin = np.clip((1.530 - y) / 0.070, 0.0, 1.0)
    stache = np.exp(-((y - 1.522) / 0.013) ** 2) * np.exp(-((x / 0.035) ** 2)) * (z < -0.070)
    jaw = np.clip((1.568 - y) / 0.060, 0.0, 1.0) * np.clip(1.0 - abs(y - 1.565) / 0.06, 0.0, 1.0)
    curl = 0.0012 * np.sin(x * 150.0 + y * 130.0)
    push = (0.0060 * chin + 0.0038 * stache + 0.0022 * jaw) + curl
    y_drop = -0.0065 * (chin ** 1.35) * np.exp(-((x / 0.048) ** 2))
    pos_h[vi] = [x + nx * push, y + ny * push * 0.35 + y_drop, z + nz * push]

write_acc(pr_h["attributes"]["POSITION"], pos_h)
idx_h_acc, idx_h_bv, idx_h_off, old_h_cnt, _, _, _, _ = get_acc_view(pr_h["indices"])
new_h_flat = np.ascontiguousarray(np.array(keep_tris_h, dtype=np.uint16).reshape(-1))
new_h_bytes = new_h_flat.tobytes()
orig_bin[idx_h_off : idx_h_off + old_h_cnt * 2] = new_h_bytes + b"\x00" * (old_h_cnt * 2 - len(new_h_bytes))
idx_h_acc["count"] = int(len(new_h_flat))
idx_h_bv["byteLength"] = int(len(new_h_bytes))

# ---------------------------------------------------------
# STEP 3: Build NEW Hair & Beard Textures (5_hair.webp, 4_hair_n.webp, 3_skin.webp scalp/beard!)
#         directly from uploaded media_1798823967511_fea76de6.jpg!
# ---------------------------------------------------------
print("\n=== STEP 3: Painting NEW curly auburn-brown Pushpa hair & thick beard textures ===")
hb_raw = cv2.cvtColor(cv2.imread(str(UP / "media_1798823967511_fea76de6.jpg")), cv2.COLOR_BGR2RGB)
hh, hw = hb_raw.shape[:2]

# Pure rich curly hair texture tile — cohesive deep dark-auburn brown (no bright orange seam stripe!)
hair_crop = hb_raw[int(hh*0.14):int(hh*0.36), int(hw*0.14):int(hw*0.42)]
hair_tile = cv2.resize(hair_crop, (512, 512), interpolation=cv2.INTER_CUBIC).astype(np.float32)
hsv_h = cv2.cvtColor(hair_tile.astype(np.uint8), cv2.COLOR_RGB2HSV)
chk = (hsv_h[:,:,1] < 38) & (hsv_h[:,:,2] > 165)
hair_tile[chk] = [38.0, 22.0, 15.0]
# Even out extreme bright copper hotspot so mirrored/tiled crown reads natural dark glossy auburn-brown!
mean_h = hair_tile.mean(axis=(0, 1), keepdims=True)
hair_tile = np.clip(mean_h * 0.42 + hair_tile * 0.58, 0, 255)
# Scale down slightly into rich dark-espresso auburn tone matching the hero movie look
hair_tile = np.clip(hair_tile * np.array([0.74, 0.68, 0.66])[None, None, :], 0, 255)
# Make smooth seamless tile via 4-way mirror + gentle center crossfade
hair_tile = np.tile(hair_tile, (2, 2, 1))
hair_tile = cv2.GaussianBlur(hair_tile, (3, 3), 0.7)

# Pure dense curly beard texture tile — dark cohesive auburn-brown!
beard_crop = hb_raw[int(hh*0.68):int(hh*0.92), int(hw*0.64):int(hw*0.91)]
beard_tile = cv2.resize(beard_crop, (512, 512), interpolation=cv2.INTER_CUBIC).astype(np.float32)
hsv_b = cv2.cvtColor(beard_tile.astype(np.uint8), cv2.COLOR_RGB2HSV)
chk_b = (hsv_b[:,:,1] < 35) & (hsv_b[:,:,2] > 160)
beard_tile[chk_b] = [30.0, 19.0, 13.0]
mean_b = beard_tile.mean(axis=(0, 1), keepdims=True)
beard_tile = np.clip(mean_b * 0.35 + beard_tile * 0.65, 0, 255)
beard_tile = np.clip(beard_tile * 0.80, 0, 255)
beard_tile = np.tile(beard_tile, (2, 2, 1))

# Replace 5_hair.webp RGB while keeping soft feathery alpha edges & eyelashes!
orig_hair_rgba = np.array(Image.open(OUT / "5_hair.webp").convert("RGBA"))
new_hair_rgba = orig_hair_rgba.copy()
hy, hx = np.indices((1024, 1024))
# Eyelashes live on right side (x > 560) — keep them crisp & untouched!
hair_area = (hx <= 555)
beard_area = hair_area & (hx >= 195) & (hy >= 260) & (hy <= 760)
scalp_area = hair_area & (~beard_area)

# Softly compress bright specular streaks on hair/beard so temples blend seamlessly into scalp
new_hair_rgba[scalp_area, :3] = np.clip(hair_tile[scalp_area] * 0.80, 0, 128).astype(np.uint8)
# Boost hair alpha slightly so the new voluminous wavy hair reads dense & lush (zero thin bald patches!)
new_hair_rgba[scalp_area, 3] = np.where(orig_hair_rgba[scalp_area, 3] > 28, np.clip(orig_hair_rgba[scalp_area, 3].astype(np.int32) * 2 + 60, 0, 255), orig_hair_rgba[scalp_area, 3]).astype(np.uint8)

new_hair_rgba[beard_area, :3] = np.clip(beard_tile[beard_area] * 0.82, 0, 120).astype(np.uint8)
# Make beard significantly fuller/denser than Bunty's old patchy beard!
b_alpha = orig_hair_rgba[beard_area, 3].astype(np.int32)
new_hair_rgba[beard_area, 3] = np.where(b_alpha > 10, np.clip(b_alpha * 3 + 115, 0, 255), b_alpha).astype(np.uint8)

# Compute crisp strand-detailed hair normal map (4_hair_n.webp) from luminance gradients!
lum_h = (0.299*new_hair_rgba[:,:,0] + 0.587*new_hair_rgba[:,:,1] + 0.114*new_hair_rgba[:,:,2]).astype(np.float32)
gx = cv2.Sobel(lum_h, cv2.CV_32F, 1, 0, ksize=3) * 0.14
gy = cv2.Sobel(lum_h, cv2.CV_32F, 0, 1, ksize=3) * 0.14
nx_m = np.clip(128.0 - gx, 0, 255)
ny_m = np.clip(128.0 - gy, 0, 255)
nz_m = np.full_like(nx_m, 236.0)
new_hair_n = np.stack([nx_m, ny_m, nz_m], axis=-1).astype(np.uint8)
# Keep original eyelash normal region
orig_hn = np.array(Image.open(OUT / "4_hair_n.webp").convert("RGB").resize((1024, 1024)))
new_hair_n[:, 560:] = orig_hn[:, 560:]

# Update 3_skin.webp (2048x2048): ONLY replace the dark brown scalp hair + jaw beard under-layer
# with rich matching auburn-brown Pushpa hair & thick beard (keep eyes, skin, nose, ears, lips, teeth, hands 100% untouched!)
orig_skin = np.array(Image.open(OUT / "3_skin.webp").convert("RGB"), dtype=np.float32)
new_skin = orig_skin.copy()
sh, sw = orig_skin.shape[:2]
ht_2k = cv2.resize(hair_tile, (sw, sh), interpolation=cv2.INTER_CUBIC)
bt_2k = cv2.resize(beard_tile, (sw, sh), interpolation=cv2.INTER_CUBIC)
sy_i, sx_i = np.indices((sh, sw))

# In 3_skin.png (rotated 90°), face head island is x < 1090!
# Strictly protect ENTIRE eyes + eyebrows + nose + cheeks center zone (zero stains!)
head_zone = (sx_i < 1080)
lum_s = 0.299*orig_skin[:,:,0] + 0.587*orig_skin[:,:,1] + 0.114*orig_skin[:,:,2]
# Protect face center: forehead, eyebrows, eyes, nose, upper cheeks, lips!
face_protect = (sx_i >= 420) & (sx_i <= 740) & (sy_i >= 680) & (sy_i <= 1360)
mouth_box = (sx_i >= 740) & (sx_i <= 885) & (sy_i >= 920) & (sy_i <= 1130)

# Only recolor REAL scalp hair (very dark brown, lum < 64) outside face center!
is_scalp = head_zone & (lum_s < 66) & (sx_i < 660) & ~face_protect
is_scalp_edge = head_zone & (lum_s >= 66) & (lum_s < 90) & (sx_i < 550) & ~face_protect

# Beard under-layer ONLY strictly below nose (sx_i >= 745) or outer sideburn edges (sy < 680 / sy > 1360)
# Feathered smoothly so ZERO hard line appears on cheeks!
is_beard_raw = head_zone & ((sx_i >= 745) | (sy_i < 680) | (sy_i > 1360)) & (sx_i >= 580) & (sx_i <= 1040) & (sy_i >= 460) & (sy_i <= 1580) & (lum_s < 108) & ~face_protect & ~mouth_box
beard_mask = cv2.GaussianBlur(is_beard_raw.astype(np.float32), (0, 0), 10.0)
beard_strength = np.clip(beard_mask * np.clip((112.0 - lum_s) / 34.0, 0.0, 1.0) * 0.90, 0.0, 0.90)

new_skin[is_scalp] = ht_2k[is_scalp]
new_skin[is_scalp_edge] = orig_skin[is_scalp_edge] * 0.45 + ht_2k[is_scalp_edge] * 0.55
new_skin = new_skin * (1.0 - beard_strength[:,:,None]) + bt_2k * beard_strength[:,:,None]
# Remove "MAKEHUMAN.ORG" watermark on bottom-center of 3_skin.webp cleanly too
wm = (sy_i >= 1700) & (sx_i >= 980) & (sx_i <= 1110)
new_skin[wm] = [133.0, 94.0, 72.0]

Image.fromarray(new_hair_rgba).save(OUT / "hair_pushpa.png")
Image.fromarray(new_hair_rgba).save(OUT / "hair_pushpa.webp", "WEBP", quality=92, method=6)
Image.fromarray(new_hair_n).save(OUT / "hair_pushpa_n.webp", "WEBP", quality=90, method=6)
Image.fromarray(np.clip(new_skin, 0, 255).astype(np.uint8)).save(OUT / "skin_pushpa.png")
Image.fromarray(np.clip(new_skin, 0, 255).astype(np.uint8)).save(OUT / "skin_pushpa.webp", "WEBP", quality=92, method=6)
print("Saved hair_pushpa.webp, hair_pushpa_n.webp, skin_pushpa.webp")

# ---------------------------------------------------------
# STEP 4: Repack into bunty_pushpa_scratch.glb (with cloth_pushpa_green + new hair + new skin!)
# ---------------------------------------------------------
# Note: we must also re-bake cloth cleanly without hood/cap/drawstrings — reusing already-verified cloth_pushpa_green!
replacements = {
    0: (OUT / "cloth_pushpa_green_n.webp").read_bytes(),
    1: (OUT / "cloth_pushpa_green.webp").read_bytes(),
    2: (OUT / "cloth_pushpa_green_r.webp").read_bytes(),
    3: (OUT / "skin_pushpa.webp").read_bytes(),
    4: (OUT / "hair_pushpa_n.webp").read_bytes(),
    5: (OUT / "hair_pushpa.webp").read_bytes(),
}

# Cleanly rebuild BIN chunk copying all modified accessors & replaced images with 4-byte alignment
new_bin = bytearray()
for bv_idx, bv in enumerate(gltf["bufferViews"]):
    rep = None
    for img_idx, bdata in replacements.items():
        if gltf["images"][img_idx].get("bufferView") == bv_idx:
            rep = bdata
            break
    if rep is not None:
        chunk = rep
    else:
        off = bv.get("byteOffset", 0)
        chunk = bytes(orig_bin[off : off + bv["byteLength"]])
    pad = (4 - (len(new_bin) % 4)) % 4
    if pad:
        new_bin.extend(b"\x00" * pad)
    bv["byteOffset"] = len(new_bin)
    bv["byteLength"] = len(chunk)
    new_bin.extend(chunk)

bin_pad = (4 - (len(new_bin) % 4)) % 4
if bin_pad:
    new_bin.extend(b"\x00" * bin_pad)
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

(OUT / "bunty_pushpa_scratch.glb").write_bytes(out_glb)
print(f"\nSaved bunty_pushpa_scratch.glb ({len(out_glb)//1024} KB)!")
