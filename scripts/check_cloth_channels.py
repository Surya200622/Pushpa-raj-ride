from pathlib import Path
import numpy as np
from PIL import Image

out_dir = Path(r"d:\download\gully-rush-coimbatore\scripts\bunty_inspect")
r_img = np.array(Image.open(out_dir / "2_cloth_r.webp").convert("RGB"))
print("cloth_r shape:", r_img.shape, "min/max per channel:", r_img.min(axis=(0,1)), r_img.max(axis=(0,1)), "mean:", r_img.mean(axis=(0,1)).round(1))
# In glTF metallicRoughnessTexture: G=roughness, B=metalness!
# Sample shirt center (1024, 1200) and jeans (250, 400)
print("cloth_r shirt center (G=rough, B=metal):", r_img[1200, 1024])
print("cloth_r jeans (G=rough, B=metal):", r_img[400, 250])

skin = np.array(Image.open(out_dir / "3_skin.webp").convert("RGB"))
# Sample hand skin region (top right of 3_skin.png around y=250, x=1300)
# First convert and check mean of hand pixels
hand_crop = skin[150:400, 1200:1900]
print("skin hand crop mean RGB:", hand_crop.mean(axis=(0,1)).round(1))
# Also neck/chest skin patch (right middle below eyes: y=1020..1200, x=1150..1750)
neck_crop = skin[1020:1200, 1150:1750]
print("skin neck/forearm match mean RGB:", neck_crop.mean(axis=(0,1)).round(1))

# Check uploaded green shirt front & back sizes
up = Path(r"C:\Users\Classic\.gemini\antigravity\brain\6d21bfc2-4b5e-41fd-a7e0-627d52997da6\.user_uploaded")
for name in ["media_1798822492332_071eae41.jpg", "media_1798822489929_e46e803c.jpg", "media_1798822640851_8dbdb5b1.jpg"]:
    im = Image.open(up / name)
    print(name, im.size, im.mode)
