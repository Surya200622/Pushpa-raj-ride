from pathlib import Path
from PIL import Image

UPLOAD_DIR = Path(r"C:\Users\Classic\.gemini\antigravity\brain\6d21bfc2-4b5e-41fd-a7e0-627d52997da6\.user_uploaded")
UI_DIR = Path(r"d:\download\gully-rush-coimbatore\kanpur-game-main\ui")

# Order: iconic green RX100 + temple shot first so loading opens with Coimbatore vibe!
wallpapers = [
    ("media_1798820696575_b543e9ff.jpg", "load-1.webp"),  # Green shirt, RX100, South Indian temple, auto, heli
    ("media_1798820696401_5f60f544.jpg", "load-2.webp"),  # Blue shirt, G-Wagon, waterfall, heli, sunset
    ("media_1798820696463_6afdc2e0.jpg", "load-3.webp"),  # Maroon shirt, village crowd, golden dust
    ("media_1798820696664_5068858b.jpg", "load-4.webp"),  # Gold/black shirt, jeep, timber logs, watchtower
]

for src_name, dst_name in wallpapers:
    img = Image.open(UPLOAD_DIR / src_name).convert("RGB")
    # Save crisp high-quality WebP (fast load, sharp 1672x941)
    out = UI_DIR / dst_name
    img.save(out, "WEBP", quality=86, method=6)
    print(f"Saved {dst_name}: {img.size}, {out.stat().st_size // 1024} KB")

# Also overwrite load-5.webp with wallpaper 1 so no old Kanpur art remains in ui/
img1 = Image.open(UPLOAD_DIR / wallpapers[0][0]).convert("RGB")
img1.save(UI_DIR / "load-5.webp", "WEBP", quality=84, method=6)
# Update preview.jpg & share.jpg with wallpaper 1 (cropped/resized nicely to 1280x720)
prev = img1.resize((1280, 720), Image.Resampling.LANCZOS)
prev.save(UI_DIR / "preview.jpg", "JPEG", quality=88)
prev.save(UI_DIR / "share.jpg", "JPEG", quality=88)
print("Updated load-5.webp, preview.jpg, share.jpg")

# Process transparent Pushpa Raj Ride PNG logo
logo = Image.open(UPLOAD_DIR / "media_1798820843676_1ea1d59f.png").convert("RGBA")
bbox = logo.getbbox()
if bbox:
    logo = logo.crop(bbox)
# Scale down cleanly to max width 960px (keeps crisp retina quality, light file size)
max_w = 960
w, h = logo.size
if w > max_w:
    new_h = round(h * (max_w / w))
    logo = logo.resize((max_w, new_h), Image.Resampling.LANCZOS)
logo_out = UI_DIR / "logo.webp"
logo.save(logo_out, "WEBP", quality=92, method=6)
print(f"Saved logo.webp: {logo.size}, {logo_out.stat().st_size // 1024} KB")

# Generate square app icons on dark #0b0c0f background with Pushpa Raj Ride logo
for sz in (32, 180, 192, 512):
    canvas = Image.new("RGBA", (sz, sz), (11, 12, 15, 255))
    pad = max(2, int(sz * 0.08))
    avail = sz - pad * 2
    lw, lh = logo.size
    scale = min(avail / lw, avail / lh)
    rw, rh = max(1, round(lw * scale)), max(1, round(lh * scale))
    resized = logo.resize((rw, rh), Image.Resampling.LANCZOS)
    canvas.paste(resized, ((sz - rw) // 2, (sz - rh) // 2), resized)
    icon_out = UI_DIR / f"icon-{sz}.png"
    canvas.convert("RGB").save(icon_out, "PNG", optimize=True)
    print(f"Saved icon-{sz}.png")
