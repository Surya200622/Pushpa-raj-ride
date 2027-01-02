import json, struct, gzip
from pathlib import Path
import numpy as np
import cv2
from PIL import Image, ImageDraw

UP = Path(r"C:\Users\Classic\.gemini\antigravity\brain\6d21bfc2-4b5e-41fd-a7e0-627d52997da6\.user_uploaded")
OUT = Path(r"d:\download\gully-rush-coimbatore\scripts\bunty_inspect")
GAME_GLB_Z = Path(r"d:\download\gully-rush-coimbatore\kanpur-game-main\models\people\bunty.glb.z")

# ---------------------------------------------------------
# 1. Load GLB geometry for LOD0_cloth (mesh 0)
# ---------------------------------------------------------
glb_bytes = (OUT / "bunty.glb").read_bytes()
chunk_len, _ = struct.unpack("<II", glb_bytes[12:20])
gltf = json.loads(glb_bytes[20:20+chunk_len].decode("utf-8"))
bin_start = 20 + chunk_len
bin_data = glb_bytes[bin_start+8:]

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

prim = gltf["meshes"][0]["primitives"][0]
pos = read_accessor(prim["attributes"]["POSITION"])
uv = read_accessor(prim["attributes"]["TEXCOORD_0"])
nrm = read_accessor(prim["attributes"]["NORMAL"])
tris = read_accessor(prim["indices"]).reshape(-1, 3)

# ---------------------------------------------------------
# 2. Load original textures (for natural fabric crease shading!)
# ---------------------------------------------------------
W, H = 2048, 2048
orig_cloth = np.array(Image.open(OUT / "1_cloth.webp").convert("RGB"), dtype=np.float32)
orig_r = np.array(Image.open(OUT / "2_cloth_r.webp").convert("RGB"), dtype=np.float32)
orig_n = np.array(Image.open(OUT / "0_cloth_n.webp").convert("RGB"), dtype=np.float32)

# Grayscale fold modulation centered around 1.0 (preserves authentic hoodie/jeans cloth wrinkles!)
orig_lum = (0.299 * orig_cloth[:,:,0] + 0.587 * orig_cloth[:,:,1] + 0.114 * orig_cloth[:,:,2]) / 255.0
# Smooth local mean so dark vs light color blocks don't imprint onto our new shirt!
local_mean = cv2.GaussianBlur(orig_lum, (0, 0), 38.0)
fold_detail = np.clip(1.0 + (orig_lum - local_mean) * 2.1, 0.78, 1.18)

# ---------------------------------------------------------
# 3. Rasterize 3D (x, y, z) and island ID per UV texel (2048x2048)
# ---------------------------------------------------------
pos_map = np.zeros((H, W, 3), dtype=np.float32)
nrm_map = np.zeros((H, W, 3), dtype=np.float32)
hit_map = np.zeros((H, W), dtype=np.uint8)  # 0=empty, 1=torso, 2=sleeve, 3=pants, 4=shoe, 5=hood/collar, 6=cap

# Triangle classification based on UV centroid + 3D Y
tc = uv[tris].mean(axis=1)
pc = pos[tris].mean(axis=1)

print("Rasterizing exact 3D position map onto 2048x2048 UV space...")
for ti, (a, b, c) in enumerate(tris):
    u0_t, v0_t = float(tc[ti, 0]), float(tc[ti, 1])
    y_t = float(pc[ti, 1])
    # Classify island cleanly from uv_diag.png
    if (u0_t < 0.22 or u0_t > 0.78) and v0_t >= 0.83:
        island = 6  # cap
    elif y_t < 0.105 and v0_t >= 0.70:
        island = 4  # shoes / soles (strictly exclude ankle pant cuffs!)
    elif (u0_t < 0.30 or u0_t > 0.70) and v0_t < 0.43:
        island = 3  # pants legs
    elif (u0_t < 0.31 or u0_t > 0.69) and 0.43 <= v0_t < 0.85:
        island = 2  # sleeves
    elif 0.26 <= u0_t <= 0.74 and v0_t >= 0.83:
        island = 5  # hood / collar / drawstrings
    else:
        island = 1  # center torso (front & back!)

    px_x = uv[[a, b, c], 0] * W
    px_y = uv[[a, b, c], 1] * H
    x0 = max(0, int(np.floor(px_x.min())) - 1)
    x1 = min(W - 1, int(np.ceil(px_x.max())) + 1)
    y0 = max(0, int(np.floor(px_y.min())) - 1)
    y1 = min(H - 1, int(np.ceil(px_y.max())) + 1)
    if x1 < x0 or y1 < y0:
        continue
    xa, xb, xc = px_x
    ya, yb, yc = px_y
    denom = (yb - yc) * (xa - xc) + (xc - xb) * (ya - yc)
    if abs(denom) < 1e-6:
        continue
    xs = np.arange(x0, x1 + 1, dtype=np.float32)[None, :] + 0.5
    ys = np.arange(y0, y1 + 1, dtype=np.float32)[:, None] + 0.5
    w0 = ((yb - yc) * (xs - xc) + (xc - xb) * (ys - yc)) / denom
    w1 = ((yc - ya) * (xs - xc) + (xa - xc) * (ys - yc)) / denom
    w2 = 1.0 - w0 - w1
    inside = (w0 >= -0.02) & (w1 >= -0.02) & (w2 >= -0.02)
    if not np.any(inside):
        continue
    sub_hit = hit_map[y0:y1+1, x0:x1+1]
    sub_pos = pos_map[y0:y1+1, x0:x1+1]
    sub_nrm = nrm_map[y0:y1+1, x0:x1+1]
    sub_hit[inside] = island
    sub_pos[inside, 0] = w0[inside]*pos[a,0] + w1[inside]*pos[b,0] + w2[inside]*pos[c,0]
    sub_pos[inside, 1] = w0[inside]*pos[a,1] + w1[inside]*pos[b,1] + w2[inside]*pos[c,1]
    sub_pos[inside, 2] = w0[inside]*pos[a,2] + w1[inside]*pos[b,2] + w2[inside]*pos[c,2]
    sub_nrm[inside, 0] = w0[inside]*nrm[a,0] + w1[inside]*nrm[b,0] + w2[inside]*nrm[c,0]
    sub_nrm[inside, 1] = w0[inside]*nrm[a,1] + w1[inside]*nrm[b,1] + w2[inside]*nrm[c,1]
    sub_nrm[inside, 2] = w0[inside]*nrm[a,2] + w1[inside]*nrm[b,2] + w2[inside]*nrm[c,2]

# ---------------------------------------------------------
# 4. Prepare ultra-crisp Green Baroque FRONT & BACK shirt textures
#    (zero hanger background, rich emerald green, crisp gold baroque, red handprint!)
# ---------------------------------------------------------
def prepare_green_front():
    raw = cv2.imread(str(UP / "media_1798822492332_071eae41.jpg"))  # BGR
    raw = cv2.cvtColor(raw, cv2.COLOR_BGR2RGB)
    # Crop tightly to torso body (exclude hanger neck gap, grey wall, hanging sleeve wings)
    h, w = raw.shape[:2]
    crop = raw[int(h*0.235):int(h*0.91), int(w*0.23):int(w*0.77)]
    # Upscale crisply with cubic + gentle edge sharpening
    up = cv2.resize(crop, (1024, 1280), interpolation=cv2.INTER_CUBIC)
    blur = cv2.GaussianBlur(up, (0, 0), 2.2)
    up = np.clip(up.astype(np.float32) * 1.48 - blur.astype(np.float32) * 0.48, 0, 255).astype(np.float32)
    # Boost emerald richness & golden warmth slightly so it pops under game sun
    hsv = cv2.cvtColor(up.astype(np.uint8), cv2.COLOR_RGB2HSV).astype(np.float32)
    # Clean any low-saturation grey hanger/edge pixels -> rich deep emerald
    grey_mask = (hsv[:,:,1] < 48) & (hsv[:,:,2] > 95) & (hsv[:,:,2] < 210)
    # Only replace grey near outer borders (don't touch crisp white diagonal stripes!)
    border = np.zeros(grey_mask.shape, dtype=np.uint8)
    border[:80, :] = 1
    border[:, :45] = 1
    border[:, -45:] = 1
    replace = grey_mask & (border > 0)
    up[replace] = [2, 118, 72]
    # Gentle saturation boost for game PBR vibrancy
    hsv = cv2.cvtColor(up.astype(np.uint8), cv2.COLOR_RGB2HSV).astype(np.float32)
    hsv[:,:,1] = np.clip(hsv[:,:,1] * 1.18, 0, 255)
    up = cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2RGB).astype(np.float32)
    return up

def prepare_green_back():
    raw = cv2.imread(str(UP / "media_1798822489929_e46e803c.jpg"))  # BGR
    raw = cv2.cvtColor(raw, cv2.COLOR_BGR2RGB)
    h, w = raw.shape[:2]
    # Crop tightly to back torso (keep full red handprint + diagonal shoulder stripes + gold baroque!)
    crop = raw[int(h*0.14):int(h*0.95), int(w*0.13):int(w*0.86)]
    up = cv2.resize(crop, (1024, 1280), interpolation=cv2.INTER_CUBIC)
    # Detect pure white / off-white cutout background near outer border only!
    white = (up[:,:,0] > 208) & (up[:,:,1] > 208) & (up[:,:,2] > 208)
    # Keep internal white diagonal stripes untouched — floodfill from outer edges!
    mask = np.zeros((up.shape[0]+2, up.shape[1]+2), np.uint8)
    bg = white.astype(np.uint8) * 255
    for sx, sy in [(0,0),(up.shape[1]-1,0),(0,up.shape[0]-1),(up.shape[1]-1,up.shape[0]-1),(0,up.shape[0]//2),(up.shape[1]-1,up.shape[0]//2),(0,int(up.shape[0]*0.25)),(up.shape[1]-1,int(up.shape[0]*0.25))]:
        if bg[sy, sx] == 255:
            cv2.floodFill(bg, mask, (sx, sy), 128)
    outer_bg = cv2.dilate((bg == 128).astype(np.uint8), np.ones((11, 11), np.uint8)) > 0
    up = up.astype(np.float32)
    up[outer_bg] = [4, 114, 68]
    # Also softly clean side armpit fringes
    h_u, w_u = up.shape[:2]
    xx_u = np.arange(w_u)[None, :]
    side_fade = np.clip((np.abs(xx_u - w_u * 0.5) - w_u * 0.42) / (w_u * 0.08), 0.0, 1.0)
    up = up * (1.0 - side_fade[:,:,None]) + np.array([4, 114, 68], dtype=np.float32)[None, None, :] * side_fade[:,:,None]
    # Mild sharpening & saturation boost so the crimson handprint & gold filigree POP!
    blur = cv2.GaussianBlur(up, (0, 0), 2.0)
    up = np.clip(up * 1.40 - blur * 0.40, 0, 255)
    hsv = cv2.cvtColor(up.astype(np.uint8), cv2.COLOR_RGB2HSV).astype(np.float32)
    hsv[:,:,1] = np.clip(hsv[:,:,1] * 1.18, 0, 255)
    up = cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2RGB).astype(np.float32)
    return up

def prepare_sleeve_tile(front_tex):
    # Emerald base with rich gold baroque motif for the short sleeve (zero grey wall bleed!)
    raw = cv2.imread(str(UP / "media_1798822492332_071eae41.jpg"))
    raw = cv2.cvtColor(raw, cv2.COLOR_BGR2RGB)
    h, w = raw.shape[:2]
    # Take pure inner emerald & gold baroque chest panel (avoids grey background completely!)
    crop = raw[int(h*0.28):int(h*0.64), int(w*0.29):int(w*0.49)]
    tile = cv2.resize(crop, (512, 512), interpolation=cv2.INTER_CUBIC).astype(np.float32)
    hsv_check = cv2.cvtColor(tile.astype(np.uint8), cv2.COLOR_RGB2HSV)
    grey_bg = (hsv_check[:,:,1] < 58) & (hsv_check[:,:,2] > 60)
    tile[grey_bg] = [4.0, 114.0, 68.0]
    blur = cv2.GaussianBlur(tile, (0, 0), 1.8)
    tile = np.clip(tile * 1.4 - blur * 0.4, 0, 255)
    hsv = cv2.cvtColor(tile.astype(np.uint8), cv2.COLOR_RGB2HSV).astype(np.float32)
    hsv[:,:,1] = np.clip(hsv[:,:,1] * 1.22, 0, 255)
    return cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2RGB).astype(np.float32)

print("Preparing crisp Green Baroque Pushpa Raj shirt textures...")
shirt_front = prepare_green_front()
shirt_back = prepare_green_back()
sleeve_tile = prepare_sleeve_tile(shirt_front)

# ---------------------------------------------------------
# 5. Build new albedo (cloth), metallic/roughness (cloth_r), and normal (cloth_n)
# ---------------------------------------------------------
out_c = orig_cloth.copy()
out_r = np.zeros_like(orig_r)
out_r[:,:,0] = 255.0   # AO default full
out_r[:,:,1] = 210.0   # roughness matte fabric
out_r[:,:,2] = 0.0     # non-metal
out_n = orig_n.copy()

EMERALD_BASE = np.array([4.0, 114.0, 68.0], dtype=np.float32)
TROUSER_BASE = np.array([38.0, 26.0, 21.0], dtype=np.float32)   # Deep tailored espresso brown matching hero photo
BELT_LEATHER = np.array([58.0, 34.0, 20.0], dtype=np.float32)   # Rich saddle-brown leather belt for crisp contrast
SKIN_TONE = np.array([133.0, 94.0, 72.0], dtype=np.float32)     # Exact match to Bunty's 3_skin.webp!
GOLD_BRIGHT = np.array([234.0, 184.0, 72.0], dtype=np.float32)
GOLD_DEEP = np.array([154.0, 108.0, 32.0], dtype=np.float32)
LOAFER_BROWN = np.array([44.0, 27.0, 19.0], dtype=np.float32)
SOLE_DARK = np.array([20.0, 16.0, 14.0], dtype=np.float32)

# Subtle woven wool grain for tailored espresso trousers
rng = np.random.default_rng(42)
wool_noise = rng.normal(0.0, 4.0, (H, W)).astype(np.float32)
wool_noise = cv2.GaussianBlur(wool_noise, (3, 5), 0.7)
# Subtle vertical trouser sheen/tweed texture
yy_idx, xx_idx = np.indices((H, W))
stripe_grain = (np.sin(xx_idx * 0.9) * 2.0 + np.sin(yy_idx * 1.4) * 1.5).astype(np.float32)

# === A. TORSO (island == 1): Tucked-in Shirt + Seamless 360° Leather Belt + Golden Buckle + Trouser Waist ===
BELT_BOT = 0.942
BELT_TOP = 0.988
SHIRT_TOP = 1.456
TORSO_X = 0.215

m_torso = (hit_map == 1)
tx = pos_map[:,:,0]
ty = pos_map[:,:,1]
tz = pos_map[:,:,2]
nz = nrm_map[:,:,2]

# 1) Upper torso = SHIRT (ty >= BELT_TOP)
m_front_shirt = m_torso & (ty >= BELT_TOP) & (tz < 0.01)
m_back_shirt = m_torso & (ty >= BELT_TOP) & (tz >= 0.01)

# Map front shirt using exact 3D X and Y!
if np.any(m_front_shirt):
    # Note: in front view looking from -Z, player's right is -X, player's left is +X
    su = np.clip((tx[m_front_shirt] + TORSO_X) / (2.0 * TORSO_X), 0.0, 0.999)
    # Top of shirt (y=SHIRT_TOP) -> image row 0, bottom (y=BELT_TOP) -> image bottom!
    sv = np.clip((SHIRT_TOP - ty[m_front_shirt]) / (SHIRT_TOP - BELT_TOP), 0.0, 0.999)
    ix = (su * (shirt_front.shape[1] - 1)).astype(np.int32)
    iy = (sv * (shirt_front.shape[0] - 1)).astype(np.int32)
    col = shirt_front[iy, ix].copy()
    # Side seam emerald blending so wrap-around edge at |x|>0.175 is smooth
    edge_blend = np.clip((np.abs(tx[m_front_shirt]) - 0.165) / 0.045, 0.0, 0.75)[:, None]
    col = col * (1.0 - edge_blend) + EMERALD_BASE * edge_blend
    # Subtle tucked-in crease AO shadow right above the belt (0.988..1.018)!
    tuck_ao = np.clip(0.76 + (ty[m_front_shirt] - BELT_TOP) / 0.032 * 0.24, 0.76, 1.0)[:, None]
    col *= tuck_ao
    # Crisp vertical fold pleats radiating softly from belt tuck
    pleat = 1.0 + 0.055 * np.sin(tx[m_front_shirt] * 78.0) * np.clip(1.0 - (ty[m_front_shirt] - BELT_TOP) / 0.08, 0.0, 1.0)
    col *= pleat[:, None]
    # Center front vertical golden braided placket + dark buttons!
    ax = np.abs(tx[m_front_shirt])
    placket = ax < 0.011
    placket_edge = (ax >= 0.009) & (ax < 0.012)
    col[placket] = col[placket] * 0.35 + np.array([218.0, 168.0, 62.0]) * 0.65
    col[placket_edge] *= 0.62
    for by in [1.03, 1.10, 1.17, 1.24, 1.31, 1.37]:
        btn = (ax < 0.0055) & (np.abs(ty[m_front_shirt] - by) < 0.0065)
        col[btn] = [28.0, 22.0, 18.0]
    # Open collar V-neck peek at very top (warm skin + subtle gold chain!)
    v_open = (ty[m_front_shirt] > 1.365) & (ax < (ty[m_front_shirt] - 1.365) * 0.58)
    col[v_open] = SKIN_TONE * 0.94
    chain = (ty[m_front_shirt] > 1.375) & (np.abs((ty[m_front_shirt] - 1.385) - (ax ** 2) * 14.0) < 0.004) & v_open
    col[chain] = GOLD_BRIGHT

    # Multiply original realistic cloth wrinkles!
    col *= fold_detail[m_front_shirt][:, None]
    out_c[m_front_shirt] = np.clip(col, 0, 255)
    # Silky satin sheen on shirt
    out_r[m_front_shirt, 1] = 178.0
    out_r[m_front_shirt, 2] = 18.0

# Map back shirt with BIG crisp RED HANDPRINT dead center!
if np.any(m_back_shirt):
    # Back view looking from +Z: flip horizontal so it's un-mirrored from behind!
    su = np.clip((-tx[m_back_shirt] + TORSO_X) / (2.0 * TORSO_X), 0.0, 0.999)
    sv = np.clip((SHIRT_TOP - ty[m_back_shirt]) / (SHIRT_TOP - BELT_TOP), 0.0, 0.999)
    ix = (su * (shirt_back.shape[1] - 1)).astype(np.int32)
    iy = (sv * (shirt_back.shape[0] - 1)).astype(np.int32)
    col = shirt_back[iy, ix].copy()
    edge_blend = np.clip((np.abs(tx[m_back_shirt]) - 0.165) / 0.045, 0.0, 0.70)[:, None]
    col = col * (1.0 - edge_blend) + EMERALD_BASE * edge_blend
    # Tucked-in shadow & subtle fabric gathers right above belt on the back!
    tuck_ao = np.clip(0.75 + (ty[m_back_shirt] - BELT_TOP) / 0.032 * 0.25, 0.75, 1.0)[:, None]
    col *= tuck_ao
    pleat = 1.0 + 0.055 * np.sin(tx[m_back_shirt] * 72.0) * np.clip(1.0 - (ty[m_back_shirt] - BELT_TOP) / 0.08, 0.0, 1.0)
    col *= pleat[:, None]
    col *= fold_detail[m_back_shirt][:, None]
    out_c[m_back_shirt] = np.clip(col, 0, 255)
    out_r[m_back_shirt, 1] = 178.0
    out_r[m_back_shirt, 2] = 18.0

# 2) Lower torso = TAILORED DARK ESPRESSO TROUSERS (ty < BELT_BOT)
m_torso_pants = m_torso & (ty < BELT_BOT)
if np.any(m_torso_pants):
    col = TROUSER_BASE[None, :] + (wool_noise[m_torso_pants] + stripe_grain[m_torso_pants])[:, None]
    # Crisp shadow right under belt
    ub_ao = np.clip(0.76 + (BELT_BOT - ty[m_torso_pants]) / 0.018 * 0.24, 0.76, 1.0)[:, None]
    col *= ub_ao
    # Front fly stitching line
    fly = (tz[m_torso_pants] < 0) & (np.abs(tx[m_torso_pants]) < 0.004) & (ty[m_torso_pants] < BELT_BOT - 0.01)
    col[fly] *= 0.68
    # Side slash pocket seams
    pkt = (tz[m_torso_pants] < 0) & (np.abs(np.abs(tx[m_torso_pants]) - (0.14 - (BELT_BOT - ty[m_torso_pants])*0.35)) < 0.004) & (ty[m_torso_pants] > BELT_BOT - 0.085)
    col[pkt] *= 0.70
    col *= (0.94 + 0.06 * fold_detail[m_torso_pants])[:, None]
    out_c[m_torso_pants] = np.clip(col, 0, 255)
    out_r[m_torso_pants, 1] = 225.0
    out_r[m_torso_pants, 2] = 0.0

# 3) SEAMLESS 360° LEATHER BELT (BELT_BOT <= ty < BELT_TOP)
m_belt = m_torso & (ty >= BELT_BOT) & (ty < BELT_TOP)
if np.any(m_belt):
    by_norm = (ty[m_belt] - BELT_BOT) / (BELT_TOP - BELT_BOT)  # 0=bottom, 1=top
    # Polished dark leather strap with rounded bevel highlighting!
    bevel = 0.85 + 0.30 * np.sin(by_norm * np.pi)
    col = BELT_LEATHER[None, :] * bevel[:, None]
    # Subtle golden-tan top & bottom edge stitching!
    stitch = ((by_norm > 0.11) & (by_norm < 0.17)) | ((by_norm > 0.83) & (by_norm < 0.89))
    dash = ((tx[m_belt] * 260.0 + tz[m_belt] * 260.0).astype(np.int32) % 2 == 0)
    col[stitch & dash] = [148.0, 108.0, 54.0]
    # Dark edge trim borders
    trim = (by_norm < 0.07) | (by_norm > 0.93)
    col[trim] *= 0.55

    # Belt loops (front left/right, side left/right, back left/right!)
    bx = tx[m_belt]
    bz = tz[m_belt]
    loop_front = (bz < 0) & ((np.abs(bx - 0.088) < 0.0085) | (np.abs(bx + 0.088) < 0.0085))
    loop_back = (bz >= 0) & ((np.abs(bx - 0.082) < 0.0085) | (np.abs(bx + 0.082) < 0.0085) | (np.abs(bx) < 0.0085))
    loop_side = np.abs(bz) < 0.014
    loops = loop_front | loop_back | loop_side
    col[loops] = BELT_LEATHER * 1.18
    # Belt loop shadow edge
    out_c[m_belt] = np.clip(col, 0, 255)
    out_r[m_belt, 1] = 92.0   # glossy leather!
    out_r[m_belt, 2] = 10.0

    # Raised belt normal feel
    out_n[m_belt, 0] = 128.0
    out_n[m_belt, 1] = 128.0 + (by_norm - 0.5) * 32.0
    out_n[m_belt, 2] = 248.0

# 4) GLEAMING GOLDEN BELT BUCKLE (front dead center!)
BUCKLE_W = 0.044  # wide crisp designer gold buckle matching hero photo!
m_buckle = m_torso & (tz < -0.02) & (np.abs(tx) <= BUCKLE_W) & (ty >= BELT_BOT - 0.007) & (ty <= BELT_TOP + 0.007)
if np.any(m_buckle):
    bx = tx[m_buckle] / BUCKLE_W  # -1..1
    by = (ty[m_buckle] - (BELT_BOT + BELT_TOP) * 0.5) / ((BELT_TOP - BELT_BOT) * 0.5 + 0.007)  # -1..1
    ax_b = np.abs(bx)
    ay_b = np.abs(by)
    # Outer metallic gold frame
    frame = (ax_b > 0.72) | (ay_b > 0.66)
    # Recessed black-gold luxury plate inside
    col = np.zeros((len(bx), 3), dtype=np.float32)
    # Diagonal metallic gold reflection sheen
    sheen = 0.82 + 0.34 * np.sin((bx * 2.1 + by * 1.5) * np.pi)
    gold_grad = GOLD_DEEP[None, :] * (1.0 - np.clip(sheen - 0.6, 0.0, 1.0))[:, None] + GOLD_BRIGHT[None, :] * np.clip(sheen - 0.55, 0.0, 1.0)[:, None]
    # Dark enamel inner plate with raised golden monogram bar/emblem!
    col[:] = [26.0, 20.0, 16.0]
    emblem_ring = ((np.sqrt((bx * 1.3)**2 + (by * 1.1)**2) > 0.36) & (np.sqrt((bx * 1.3)**2 + (by * 1.1)**2) < 0.52))
    emblem_cross = ((ax_b < 0.14) & (ay_b < 0.44)) | ((ay_b < 0.14) & (ax_b < 0.38))
    gold_px = frame | emblem_ring | emblem_cross
    col[gold_px] = np.clip(gold_grad[gold_px] * 1.15, 0, 255)
    # Bevel dark outer rim around buckle
    rim = (ax_b > 0.92) | (ay_b > 0.90)
    col[rim] *= 0.58
    out_c[m_buckle] = np.clip(col, 0, 255)
    # TRUE PBR GOLD on buckle frame & emblem!
    out_r[m_buckle, 1] = np.where(gold_px, 48.0, 105.0)
    out_r[m_buckle, 2] = np.where(gold_px, 245.0, 20.0)
    # Crisp raised normal bevel on buckle
    out_n[m_buckle, 0] = np.clip(128.0 + bx * 26.0, 0, 255)
    out_n[m_buckle, 1] = np.clip(128.0 + by * 26.0, 0, 255)
    out_n[m_buckle, 2] = 250.0

# Small golden belt strip rivet accents beside buckle
m_gold_trim = m_torso & (tz < -0.02) & (np.abs(tx) > BUCKLE_W) & (np.abs(tx) < BUCKLE_W + 0.015) & (ty >= BELT_BOT + 0.008) & (ty <= BELT_TOP - 0.008)
if np.any(m_gold_trim):
    # Subtle leather keeper band right next to buckle
    out_c[m_gold_trim] = BELT_LEATHER * 0.9
    keeper_gold = (np.abs(tx[m_gold_trim]) > BUCKLE_W + 0.005) & (np.abs(tx[m_gold_trim]) < BUCKLE_W + 0.010)
    out_c[m_gold_trim] = np.where(keeper_gold[:, None], GOLD_BRIGHT, out_c[m_gold_trim])
    out_r[m_gold_trim, 1] = np.where(keeper_gold, 60.0, 95.0)
    out_r[m_gold_trim, 2] = np.where(keeper_gold, 235.0, 0.0)

# ---------------------------------------------------------
# === B. SLEEVES (island == 2): Short Baroque Green Sleeve + Bare Forearms + Straight Gold Bracelet & Watch! ===
# ---------------------------------------------------------
m_slv = (hit_map == 2)
if np.any(m_slv):
    sx = np.abs(pos_map[m_slv, 0])
    sy = pos_map[m_slv, 1]
    sz = pos_map[m_slv, 2]
    # Compute distance along the ACTUAL diagonal arm axis (shoulder -> wrist!)
    # Shoulder ~ (0.19, 1.38), Wrist ~ (0.525, 1.015)
    ax_s, ay_s = 0.190, 1.380
    dx_a, dy_a = 0.335, -0.365
    len2_a = dx_a * dx_a + dy_a * dy_a
    t_arm = ((sx - ax_s) * dx_a + (sy - ay_s) * dy_a) / len2_a  # 0=shoulder, 1=wrist!

    SLEEVE_END = 0.44  # Crisp mid-bicep short-sleeve length!
    is_cloth = t_arm <= SLEEVE_END
    is_hem = (t_arm > SLEEVE_END - 0.035) & (t_arm <= SLEEVE_END)
    is_shadow = (t_arm > SLEEVE_END) & (t_arm <= SLEEVE_END + 0.025)

    col = np.zeros((sx.shape[0], 3), dtype=np.float32)
    # Upper sleeve baroque emerald green!
    uu = np.clip((t_arm / 0.48) * 511, 0, 511).astype(np.int32)
    vv = np.clip(((sz + 0.13) / 0.26) * 511, 0, 511).astype(np.int32)
    col[is_cloth] = sleeve_tile[vv[is_cloth], uu[is_cloth]] * (0.90 + 0.10 * fold_detail[m_slv][is_cloth, None])
    # Gold baroque border along short-sleeve cuff!
    col[is_hem] = col[is_hem] * 0.25 + GOLD_BRIGHT * 0.75

    # Bare warm forearm skin seamlessly matching Bunty's hands (3_skin.webp)!
    forearm_shade = np.clip(0.95 + 0.06 * (1.0 - t_arm), 0.88, 1.03)
    col[~is_cloth] = SKIN_TONE[None, :] * forearm_shade[~is_cloth, None]
    col[is_shadow] *= 0.76  # crisp subtle cast shadow under short-sleeve hem!

    # Right wrist GOLD BRACELET / KADA (pos X < 0, perpendicular ring at wrist!)
    r_brace = (pos_map[m_slv, 0] < 0) & (t_arm >= 0.88) & (t_arm <= 0.94)
    col[r_brace] = GOLD_BRIGHT * (0.86 + 0.24 * np.sin(sz[r_brace] * 140.0))[:, None]

    # Left wrist DARK LEATHER WATCH + GOLD BEZEL (pos X > 0, perpendicular ring at wrist!)
    l_watch = (pos_map[m_slv, 0] > 0) & (t_arm >= 0.87) & (t_arm <= 0.94)
    l_dial = l_watch & (sz < -0.015) & (sz > -0.055)
    col[l_watch] = [28.0, 22.0, 18.0]
    col[l_dial] = GOLD_BRIGHT

    out_c[m_slv] = np.clip(col, 0, 255)
    out_r[m_slv, 1] = np.where(is_cloth, 180.0, 172.0)
    out_r[m_slv, 2] = np.where(is_cloth, 15.0, 0.0)
    is_gold_acc = r_brace | l_dial | is_hem
    out_r[m_slv, 1] = np.where(is_gold_acc, 55.0, out_r[m_slv, 1])
    out_r[m_slv, 2] = np.where(is_gold_acc, 235.0, out_r[m_slv, 2])

# ---------------------------------------------------------
# === C. PANTS (island == 3): Seamless Tailored Dark Espresso-Brown Trousers! ===
# ---------------------------------------------------------
m_pants = (hit_map == 3)
if np.any(m_pants):
    col = TROUSER_BASE[None, :] + (wool_noise[m_pants] + stripe_grain[m_pants])[:, None]
    col *= (0.94 + 0.06 * fold_detail[m_pants])[:, None]
    out_c[m_pants] = np.clip(col, 0, 255)
    out_r[m_pants, 1] = 225.0
    out_r[m_pants, 2] = 0.0

# ---------------------------------------------------------
# === D. HOOD/COLLAR/DRAWSTRINGS (island == 5): Solid matching emerald green (clean collar, zero white bar!) ===
# ---------------------------------------------------------
m_hood = (hit_map == 5) | ((hit_map == 1) & (pos_map[:,:,1] > 1.43))
if np.any(m_hood):
    col = EMERALD_BASE[None, :] * (0.90 + 0.10 * fold_detail[m_hood])[:, None]
    out_c[m_hood] = np.clip(col, 0, 255)
    out_r[m_hood, 1] = 185.0
    out_r[m_hood, 2] = 12.0
# Fill the neck-hole center UV cutout (approx X=[880..1160], Y=[680..930]) with emerald so zero black line peeks through!
neck_hole = (hit_map == 0)
yy_h, xx_h = np.indices((H, W))
neck_zone = neck_hole & (xx_h >= 820) & (xx_h <= 1220) & (yy_h >= 660) & (yy_h <= 960)
out_c[neck_zone] = EMERALD_BASE
out_r[neck_zone, 1] = 185.0
out_r[neck_zone, 2] = 12.0
hit_map[neck_zone] = 5

# ---------------------------------------------------------
# === E. SHOES (island == 4): Dark Espresso Leather Loafers with Gold Horsebit! ===
# ---------------------------------------------------------
m_shoe = (hit_map == 4)
if np.any(m_shoe):
    sy = pos_map[m_shoe, 1]
    sz = pos_map[m_shoe, 2]
    is_sole = sy < 0.022
    col = np.where(is_sole[:, None], SOLE_DARK[None, :], LOAFER_BROWN[None, :] * (0.88 + 0.20 * fold_detail[m_shoe])[:, None])
    # Subtle gold horsebit buckle bar across vamp/instep
    horsebit = (sy >= 0.068) & (sy <= 0.088) & (sz <= -0.055) & (sz >= -0.095)
    col[horsebit] = GOLD_BRIGHT
    out_c[m_shoe] = np.clip(col, 0, 255)
    out_r[m_shoe, 1] = np.where(is_sole, 225.0, np.where(horsebit, 48.0, 96.0))
    out_r[m_shoe, 2] = np.where(horsebit, 240.0, 0.0)

# ---------------------------------------------------------
# === F. CAP (island == 6): Clean matte black/dark charcoal (REMOVE 'KNP' Kanpur logo!) ===
# ---------------------------------------------------------
m_cap = (hit_map == 6)
if np.any(m_cap):
    out_c[m_cap] = np.clip(np.array([22.0, 23.0, 26.0])[None, :] * fold_detail[m_cap][:, None], 0, 255)
    out_r[m_cap, 1] = 215.0
    out_r[m_cap, 2] = 0.0

# ---------------------------------------------------------
# 6. Dilate painted UV seams outward by 12px so zero black mipmap bleed appears!
# ---------------------------------------------------------
print("Dilating UV gutters for seamless WebGL mipmaps...")
mask_u8 = (hit_map > 0).astype(np.uint8)
out_c_u8 = out_c.astype(np.uint8)
out_r_u8 = out_r.astype(np.uint8)
out_n_u8 = out_n.astype(np.uint8)

# Quick iterative dilation into empty pixels
for _ in range(8):
    dil_mask = cv2.dilate(mask_u8, np.ones((5, 5), np.uint8))
    ring = (dil_mask > 0) & (mask_u8 == 0)
    if not np.any(ring):
        break
    for arr in (out_c_u8, out_r_u8, out_n_u8):
        blurred = cv2.blur(arr, (5, 5))
        arr[ring] = blurred[ring]
    mask_u8 = dil_mask

# Save inspection PNGs!
Image.fromarray(out_c_u8).save(OUT / "cloth_pushpa_green.png")
Image.fromarray(out_c_u8).save(OUT / "cloth_pushpa_green.webp", "WEBP", quality=92, method=6)
Image.fromarray(out_r_u8).save(OUT / "cloth_pushpa_green_r.webp", "WEBP", quality=90, method=6)
Image.fromarray(out_n_u8).save(OUT / "cloth_pushpa_green_n.webp", "WEBP", quality=90, method=6)

print(f"Saved cloth_pushpa_green.webp ({(OUT / 'cloth_pushpa_green.webp').stat().st_size // 1024} KB)")
print(f"Saved cloth_pushpa_green_r.webp ({(OUT / 'cloth_pushpa_green_r.webp').stat().st_size // 1024} KB)")
print(f"Saved cloth_pushpa_green_n.webp ({(OUT / 'cloth_pushpa_green_n.webp').stat().st_size // 1024} KB)")
