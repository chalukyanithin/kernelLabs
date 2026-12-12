"""Reproducible Blender 4.x script to generate motherboard.glb."""
import bpy
import os

bpy.ops.wm.read_factory_settings(use_empty=True)

# Main ATX PCB (305mm x 244mm scaled to scene units)
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0))
pcb = bpy.context.active_object
pcb.name = "Motherboard_PCB"
pcb.scale = (3.4, 0.06, 2.8)
bpy.ops.object.transform_apply(scale=True)
bpy.ops.object.modifier_add(type="BEVEL")
pcb.modifiers["Bevel"].width = 0.015
pcb.modifiers["Bevel"].segments = 2

mat_pcb = bpy.data.materials.new(name="PCB_Graphite")
mat_pcb.use_nodes = True
bsdf = mat_pcb.node_tree.nodes["Principled BSDF"]
bsdf.inputs["Base Color"].default_value = (0.045, 0.055, 0.048, 1.0)
bsdf.inputs["Roughness"].default_value = 0.58
bsdf.inputs["Metallic"].default_value = 0.18
pcb.data.materials.append(mat_pcb)

out_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../public/models"))
os.makedirs(out_dir, exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=os.path.join(out_dir, "motherboard.glb"),
    export_format="GLB",
    export_draco_mesh_compression_enable=True,
)
