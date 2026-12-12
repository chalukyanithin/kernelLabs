# KernelLabs Blender Asset Generation Scripts

These reproducible Python scripts target **Blender 4.x** (`blender --background --python <script>.py`) to generate and export compressed `.glb` hardware assets to `public/models/`.

Note: If Blender is not installed on the build host, the frontend uses the procedural PBR hardware components in `src/features/system-scene/components/` with matching dimensions and material slots.
