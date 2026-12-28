GULLY RUSH: COIMBATORE — Low-Poly Hero 3D Package
==================================================
Triangles: ~13,886
Format: glTF 2.0 (Right-handed Y-up, meters, character height ~1.88m)

Export Settings Used:
- Faceted Flat Normals: YES (non-indexed per-face normals)
- Sunglasses Included: YES
- Turntable Disc Included: NO

Contents:
- gully_rush_coimbatore_hero.glb  : Binary 3D model with all PNG textures embedded
- gully_rush_coimbatore_hero.gltf : Editable JSON source linking textures/*.png
- textures/                       : Upright glTF UV-ready procedural PNG textures
- source/gully_rush_viewer.html   : Complete standalone Three.js viewer source code

Texture Maps:
  - textures/studio_grid.png (512x512) — Studio Grid
  - textures/shirt_albedo.png (2048x1024) — Shirt 2K
  - textures/sleeve_albedo.png (512x512) — Sleeve
  - textures/collar_albedo.png (1024x192) — Collar
  - textures/trouser_albedo.png (256x256) — Trousers
  - textures/beard_albedo.png (256x128) — Beard
  - textures/stubble_alpha.png (256x96) — Stubble

Import Tips:
- Blender: File -> Import -> glTF 2.0 (.glb/.gltf). Textures & alpha stubble work directly.
- Unity / Godot / Unreal: Drop gully_rush_coimbatore_hero.glb into Assets/Content.
- Texture UV Note: All PNGs are saved upright (flipY=false) matching glTF 2.0 spec.