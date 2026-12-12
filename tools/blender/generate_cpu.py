"""Reproducible Blender 4.x script to generate cpu.glb (IHS, Die, Substrate, Socket)."""
import bpy
import os

bpy.ops.wm.read_factory_settings(use_empty=True)

def add_beveled_box(name, loc, scale, color, metallic, roughness):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    mod = obj.modifiers.new(name="Bevel", type="BEVEL")
    mod.width = 0.01
    mod.segments = 2
    mat = bpy.data.materials.new(name=f"Mat_{name}")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    obj.data.materials.append(mat)
    return obj

add_beveled_box("CPU_Socket", (0, 0.03, 0), (1.1, 0.06, 1.1), (0.12, 0.13, 0.12), 0.2, 0.6)
add_beveled_box("CPU_Substrate", (0, 0.09, 0), (0.85, 0.03, 0.85), (0.06, 0.12, 0.08), 0.2, 0.55)
add_beveled_box("CPU_Die", (0, 0.12, 0), (0.45, 0.02, 0.45), (0.1, 0.14, 0.18), 0.8, 0.18)
add_beveled_box("CPU_IHS", (0, 0.16, 0), (0.78, 0.05, 0.78), (0.68, 0.71, 0.74), 0.88, 0.3)

out_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../public/models"))
os.makedirs(out_dir, exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=os.path.join(out_dir, "cpu.glb"),
    export_format="GLB",
    export_draco_mesh_compression_enable=True,
)
