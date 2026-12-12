"""Reproducible Blender 4.x script to generate gpu.glb and memory.glb."""
import bpy
import os

bpy.ops.wm.read_factory_settings(use_empty=True)

bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0.2, 0))
shroud = bpy.context.active_object
shroud.name = "GPU_Shroud"
shroud.scale = (2.6, 0.38, 0.95)
bpy.ops.object.transform_apply(scale=True)
mod = shroud.modifiers.new(name="Bevel", type="BEVEL")
mod.width = 0.02
mod.segments = 2

out_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../public/models"))
os.makedirs(out_dir, exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=os.path.join(out_dir, "gpu.glb"),
    export_format="GLB",
    export_draco_mesh_compression_enable=True,
)
