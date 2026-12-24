"""@file generate-blender-assets.py
@brief Genere les modeles 3D GLB (chalet.glb, sapin.glb, bonhomme.glb, pere-noel.glb)
et les rendus 2.5D transparents WebP (chalet-25d.webp, sapin-25d.webp, pere-noel-25d.webp)
via Blender 5.3 CLI.
"""

import math
import os
import bpy
from mathutils import Vector


SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.abspath(os.path.join(SCRIPT_DIR, ".."))
OUT_3D_DIR = os.path.join(ROOT_DIR, "public", "assets", "3d")
OUT_25D_DIR = os.path.join(ROOT_DIR, "public", "assets", "25d")


def hex_to_rgba(hex_color):
    """@brief Convertit un code couleur hex (#RRGGBB) en RGBA lineaire Blender."""
    s = hex_color.lstrip("#")
    lin = [
        (c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
        for c in (int(s[i : i + 2], 16) / 255.0 for i in (0, 2, 4))
    ]
    return (lin[0], lin[1], lin[2], 1.0)


def make_material(name, hex_color, roughness=0.62, metallic=0.0, emission_hex=None, emission_strength=0.0):
    """@brief Cree un materiau Principled BSDF compatible Blender 5.3."""
    mat = bpy.data.materials.new(name=name)
    if not mat.node_tree:
        mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = hex_to_rgba(hex_color)
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
        if emission_hex and emission_strength > 0.0:
            bsdf.inputs["Emission Color"].default_value = hex_to_rgba(emission_hex)
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def clear_scene():
    """@brief Vide completement la scene active et les blocs orphelins."""
    bpy.ops.wm.read_factory_settings(use_empty=True)


def set_smooth(obj):
    """@brief Active le lissage des normales sur un objet maillage."""
    if obj.type != "MESH" or not obj.data:
        return
    for poly in obj.data.polygons:
        poly.use_smooth = True


def assign_mat(obj, mat):
    """@brief Assigne un materiau unique a un objet."""
    if obj.data.materials:
        obj.data.materials[0] = mat
    else:
        obj.data.materials.append(mat)


def add_box(name, size, loc, rot=(0.0, 0.0, 0.0), mat=None, bevel=0.0):
    """@brief Cree une boite dimensionnee et optionnellement chanfreinee."""
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = (size[0], size[1], size[2])
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel > 0.0:
        mod = obj.modifiers.new("Bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 1
        bpy.ops.object.modifier_apply(modifier=mod.name)
    if mat:
        assign_mat(obj, mat)
    return obj


def add_cylinder(name, radius, depth, loc, rot=(0.0, 0.0, 0.0), verts=10, mat=None, smooth=True):
    """@brief Cree un cylindre lisse."""
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    if smooth:
        set_smooth(obj)
    if mat:
        assign_mat(obj, mat)
    return obj


def add_cone(name, r1, r2, depth, loc, rot=(0.0, 0.0, 0.0), verts=10, mat=None):
    """@brief Cree un cone lisse."""
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    set_smooth(obj)
    if mat:
        assign_mat(obj, mat)
    return obj


def add_sphere(name, radius, loc, scale=(1.0, 1.0, 1.0), segs=10, rings=6, mat=None):
    """@brief Cree une sphere lisse avec echelle optionnelle."""
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=rings, radius=radius, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    set_smooth(obj)
    if mat:
        assign_mat(obj, mat)
    return obj


def add_scalloped_cone(name, radius_bottom, radius_top, height, loc, verts=18, flutes=7, flute_amp=0.08, mat=None):
    """@brief Cree un cone festonne pour les branches de sapin et la neige."""
    bpy.ops.mesh.primitive_cone_add(
        vertices=verts,
        radius1=radius_bottom,
        radius2=radius_top,
        depth=height,
        location=loc,
    )
    obj = bpy.context.active_object
    obj.name = name
    mesh = obj.data
    for v in mesh.vertices:
        if v.co.z < -height * 0.25:
            ang = math.atan2(v.co.y, v.co.x)
            wave = 1.0 + flute_amp * math.cos(flutes * ang)
            v.co.x *= wave
            v.co.y *= wave
            v.co.z += 0.03 * height * math.sin(flutes * ang)
    mesh.update()
    set_smooth(obj)
    if mat:
        assign_mat(obj, mat)
    return obj


def create_star_mesh(name, outer_r, inner_r, depth, loc, mat=None):
    """@brief Construit une etoile 3D a 5 branches facettee."""
    mesh = bpy.data.meshes.new(name)
    verts = [(0.0, -depth * 0.5, 0.0), (0.0, depth * 0.5, 0.0)]
    faces = []
    for i in range(10):
        ang = math.pi * 0.5 + i * (math.pi / 5.0)
        r = outer_r if i % 2 == 0 else inner_r
        verts.append((r * math.cos(ang), 0.0, r * math.sin(ang)))
    for i in range(10):
        a = 2 + i
        b = 2 + ((i + 1) % 10)
        faces.append((0, b, a))
        faces.append((1, a, b))
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    bpy.context.collection.objects.link(obj)
    if mat:
        assign_mat(obj, mat)
    return obj


def build_chalet_materials():
    """@brief Retourne le dictionnaire de materiaux du chalet rouge de Noel."""
    return {
        "snow": make_material("ChaletSnow", "#F5F8FC", roughness=0.72),
        "wall_red": make_material("ChaletWallRed", "#B9232E", roughness=0.58),
        "timber": make_material("ChaletTimber", "#4A2516", roughness=0.68),
        "shutter_pine": make_material("ChaletShutterPine", "#1B5E3F", roughness=0.62),
        "frame_white": make_material("ChaletFrameWhite", "#F5F8FC", roughness=0.55),
        "stone": make_material("ChaletStone", "#4B5D75", roughness=0.80),
        "rock": make_material("ChaletRock", "#556882", roughness=0.84),
        "roof": make_material("ChaletRoof", "#2A3A52", roughness=0.64),
        "brick": make_material("ChaletBrick", "#9E2A2B", roughness=0.76),
        "window_glow": make_material(
            "ChaletWindowGlow", "#FFD27A", roughness=0.18, emission_hex="#FFD27A", emission_strength=2.1
        ),
        "bulb_gold": make_material(
            "ChaletBulbGold", "#FFE28A", roughness=0.2, emission_hex="#FFD26A", emission_strength=2.2
        ),
        "bulb_red": make_material(
            "ChaletBulbRed", "#FF4B5C", roughness=0.2, emission_hex="#E63946", emission_strength=2.1
        ),
        "bulb_green": make_material(
            "ChaletBulbGreen", "#3BD17F", roughness=0.2, emission_hex="#23A45D", emission_strength=2.0
        ),
        "brass": make_material("ChaletBrass", "#E8BE6A", roughness=0.22, metallic=0.85),
        "pine": make_material("ChaletWreath", "#1B5E3F", roughness=0.68),
        "ribbon_red": make_material("ChaletRibbonRed", "#C82333", roughness=0.34),
        "ivory": make_material("ChaletGiftIvory", "#FFFDF9", roughness=0.36),
    }


def add_window(name, loc, rot_z, size, mats, objs, with_shutters=True):
    """@brief Ajoute une fenetre a carreaux lumineuse avec volets vert sapin et cadre blanc."""
    w, h = size
    group_parent = bpy.data.objects.new(name, None)
    group_parent.location = loc
    group_parent.rotation_euler = (0.0, 0.0, rot_z)
    bpy.context.collection.objects.link(group_parent)
    objs.append(group_parent)

    parts = [
        add_box(f"{name}_Glass", (w * 0.88, 0.04, h * 0.88), (0.0, 0.0, 0.0), mat=mats["window_glow"]),
        add_box(f"{name}_Top", (w + 0.07, 0.08, 0.055), (0.0, -0.02, h * 0.5), mat=mats["frame_white"]),
        add_box(f"{name}_Bot", (w + 0.10, 0.11, 0.06), (0.0, -0.03, -h * 0.5), mat=mats["frame_white"]),
        add_box(f"{name}_Left", (0.055, 0.08, h), (-w * 0.48, -0.02, 0.0), mat=mats["frame_white"]),
        add_box(f"{name}_Right", (0.055, 0.08, h), (w * 0.48, -0.02, 0.0), mat=mats["frame_white"]),
        add_box(f"{name}_MullV", (0.038, 0.05, h * 0.90), (0.0, -0.026, 0.0), mat=mats["frame_white"]),
        add_box(f"{name}_MullH", (w * 0.90, 0.05, 0.038), (0.0, -0.026, 0.0), mat=mats["frame_white"]),
        add_sphere(
            f"{name}_SillSnow", 0.052, (0.0, -0.065, -h * 0.5 + 0.032),
            scale=(w * 7.6, 0.92, 0.52), segs=6, rings=4, mat=mats["snow"],
        ),
    ]
    if with_shutters:
        sw = w * 0.38
        parts.append(add_box(f"{name}_ShutL", (sw, 0.05, h * 0.96), (-w * 0.5 - sw * 0.56, -0.02, 0.0), mat=mats["shutter_pine"]))
        parts.append(add_box(f"{name}_ShutR", (sw, 0.05, h * 0.96), (w * 0.5 + sw * 0.56, -0.02, 0.0), mat=mats["shutter_pine"]))

    for p in parts:
        p.parent = group_parent
        objs.append(p)


def add_snow_rock_cluster(name, loc, scale_val, mats, objs):
    """@brief Ajoute un groupe de rochers gris bleute coiffes de neige blanche."""
    specs = [
        ((0.0, 0.0, 0.14), (0.42, 0.34, 0.28), (0.1, -0.1, 0.3)),
        ((0.26, -0.14, 0.10), (0.28, 0.25, 0.20), (-0.1, 0.15, 0.9)),
        ((-0.24, -0.10, 0.09), (0.24, 0.22, 0.18), (0.08, 0.12, -0.5)),
    ]
    for idx, (off, sc, rot) in enumerate(specs):
        rx = loc[0] + off[0] * scale_val
        ry = loc[1] + off[1] * scale_val
        rz = loc[2] + off[2] * scale_val
        rock = add_sphere(
            f"{name}_Rock{idx}",
            0.75 * scale_val,
            (rx, ry, rz),
            scale=sc,
            segs=7,
            rings=5,
            mat=mats["rock"],
        )
        rock.rotation_euler = rot
        objs.append(rock)
        cap = add_sphere(
            f"{name}_Cap{idx}",
            0.70 * scale_val,
            (rx, ry, rz + 0.14 * sc[2] * scale_val + 0.06 * scale_val),
            scale=(sc[0] * 0.88, sc[1] * 0.88, sc[2] * 0.42),
            segs=7,
            rings=4,
            mat=mats["snow"],
        )
        cap.rotation_euler = rot
        objs.append(cap)


def build_snow_landscape(mats, objs):
    """@brief Construit le terrain enneige vallonne blanc doux, les rochers enneiges, congeres et cadeaux."""
    rings = 8
    segs = 20
    radius_max = 4.2
    mesh = bpy.data.meshes.new("Chalet_SnowTerrainMesh")
    verts = [(0.0, 0.0, 0.13)]
    faces = []
    for r_idx in range(1, rings + 1):
        t = r_idx / rings
        rad = radius_max * t
        for s_idx in range(segs):
            ang = (2.0 * math.pi * s_idx) / segs
            x = rad * math.cos(ang)
            y = rad * math.sin(ang) * 0.86
            if rad < 1.55:
                z = 0.12 + 0.02 * math.sin(x * 1.4)
            elif rad < 3.55:
                hill = 0.17 * math.sin(x * 1.15 + 0.4) * math.cos(y * 1.1) + 0.11 * math.cos(ang * 3.0)
                z = 0.10 + hill * (1.0 - max(0.0, (rad - 3.0) / 0.9))
            else:
                z = -0.14
            verts.append((x, y, z))

    for s_idx in range(segs):
        s_next = (s_idx + 1) % segs
        faces.append((0, 1 + s_idx, 1 + s_next))
    for r_idx in range(1, rings):
        row_a = 1 + (r_idx - 1) * segs
        row_b = 1 + r_idx * segs
        for s_idx in range(segs):
            s_next = (s_idx + 1) % segs
            faces.append((row_a + s_idx, row_b + s_idx, row_b + s_next, row_a + s_next))

    mesh.from_pydata(verts, [], faces)
    mesh.update()
    terrain = bpy.data.objects.new("Chalet_SnowTerrain", mesh)
    bpy.context.collection.objects.link(terrain)
    set_smooth(terrain)
    assign_mat(terrain, mats["snow"])
    objs.append(terrain)

    # Congeres douces
    drifts = [
        ("Drift_L", (-1.88, -1.16, 0.02), (1.15, 0.82, 0.22)),
        ("Drift_R", (1.92, -1.08, 0.02), (1.18, 0.84, 0.22)),
        ("Drift_Back", (0.12, 1.58, 0.05), (1.95, 0.92, 0.26)),
    ]
    for dname, dloc, dscale in drifts:
        objs.append(add_sphere(dname, 1.0, dloc, scale=dscale, segs=8, rings=5, mat=mats["snow"]))

    # 3 groupes de rochers enneiges
    add_snow_rock_cluster("RockCluster_L", (-1.92, -0.95, 0.06), 1.05, mats, objs)
    add_snow_rock_cluster("RockCluster_R", (1.95, -0.82, 0.06), 0.95, mats, objs)
    add_snow_rock_cluster("RockCluster_Back", (-1.45, 1.48, 0.08), 1.1, mats, objs)

    # 3 cadeaux 3D pres du perron
    gifts = [
        ("ChaletGift_1", (-0.56, -1.32, 0.24), (0.28, 0.28, 0.24), 0.24, mats["ribbon_red"], mats["brass"]),
        ("ChaletGift_2", (0.56, -1.30, 0.22), (0.24, 0.24, 0.20), -0.32, mats["shutter_pine"], mats["brass"]),
        ("ChaletGift_3", (0.78, -1.08, 0.20), (0.20, 0.20, 0.16), 0.18, mats["ivory"], mats["ribbon_red"]),
    ]
    for gname, (gx, gy, gz), (gw, gd, gh), grot, box_mat, rib_mat in gifts:
        objs.append(add_box(f"{gname}_Box", (gw, gd, gh), (gx, gy, gz), rot=(0.0, 0.0, grot), mat=box_mat))
        objs.append(add_box(f"{gname}_Lid", (gw + 0.03, gd + 0.03, 0.045), (gx, gy, gz + gh * 0.5), rot=(0.0, 0.0, grot), mat=box_mat))
        objs.append(add_box(f"{gname}_RibA", (gw + 0.038, 0.04, gh + 0.052), (gx, gy, gz + 0.012), rot=(0.0, 0.0, grot), mat=rib_mat))
        objs.append(add_box(f"{gname}_RibB", (0.04, gd + 0.038, gh + 0.052), (gx, gy, gz + 0.012), rot=(0.0, 0.0, grot), mat=rib_mat))
        objs.append(add_sphere(f"{gname}_Bow", 0.042, (gx, gy, gz + gh * 0.5 + 0.042), scale=(1.35, 0.85, 0.65), segs=6, rings=4, mat=rib_mat))


def build_chalet_model(include_terrain=True):
    """@brief Modelise le chalet rouge Noel chaleureux, toit enneige, poutres et guirlande."""
    mats = build_chalet_materials()
    objs = []

    if include_terrain:
        build_snow_landscape(mats, objs)
    objs.append(add_box("Chalet_StonePlinth", (2.54, 1.96, 0.26), (0.0, 0.0, 0.22), mat=mats["stone"], bevel=0.02))

    # Murs rouge Noel + poutres bois fonce
    objs.append(add_box("Chalet_MainBody", (2.42, 1.86, 1.32), (0.0, 0.0, 0.98), mat=mats["wall_red"]))
    for z in (0.44, 1.56):
        objs.append(add_box(f"Chalet_HorizBeam_{z:.2f}", (2.48, 1.92, 0.075), (0.0, 0.0, z), mat=mats["timber"]))
    for cx in (-1.20, 1.20):
        for cy in (-0.92, 0.92):
            objs.append(add_box(f"Chalet_Post_{cx}_{cy}", (0.10, 0.10, 1.34), (cx, cy, 0.98), mat=mats["timber"]))

    # Pignons triangulaires rouge Noel
    gable_mesh = bpy.data.meshes.new("Chalet_GableMesh")
    hw, hd, z0, ztop = 1.21, 0.93, 1.62, 2.54
    g_verts = [
        (-hw, -hd, z0), (hw, -hd, z0), (0.0, -hd, ztop),
        (-hw, hd, z0), (hw, hd, z0), (0.0, hd, ztop),
    ]
    g_faces = [(0, 1, 2), (5, 4, 3), (0, 2, 5, 3), (1, 4, 5, 2), (0, 3, 4, 1)]
    gable_mesh.from_pydata(g_verts, [], g_faces)
    gable_mesh.update()
    gable_obj = bpy.data.objects.new("Chalet_Gable", gable_mesh)
    bpy.context.collection.objects.link(gable_obj)
    assign_mat(gable_obj, mats["wall_red"])
    objs.append(gable_obj)

    # Grand toit pentu + epaisse neige blanche pure
    slope_len = 1.76
    slope_angle = math.atan2(ztop - z0, hw)
    for side in (-1, 1):
        cx = side * 0.68
        cz = 2.05
        rot_y = side * slope_angle
        objs.append(
            add_box(
                f"Chalet_RoofWood_{side}",
                (slope_len, 2.34, 0.10),
                (cx, 0.0, cz),
                rot=(0.0, rot_y, 0.0),
                mat=mats["roof"],
            )
        )
        objs.append(
            add_box(
                f"Chalet_RoofSnow_{side}",
                (slope_len + 0.16, 2.46, 0.21),
                (cx + side * 0.02, 0.0, cz + 0.12),
                rot=(0.0, rot_y, 0.0),
                mat=mats["snow"],
                bevel=0.055,
            )
        )

    objs.append(add_cylinder("Chalet_RoofRidgeSnow", 0.14, 2.40, (0.0, 0.0, 2.60), rot=(math.pi * 0.5, 0.0, 0.0), verts=10, mat=mats["snow"]))

    for side in (-1, 1):
        ex = side * 1.40
        ez = 1.49
        for iy in range(-3, 4):
            r = 0.115 if iy % 2 == 0 else 0.095
            objs.append(add_sphere(f"Chalet_EaveSnow_{side}_{iy}", r, (ex, iy * 0.34, ez), scale=(0.95, 1.85, 0.75), segs=6, rings=4, mat=mats["snow"]))

    # Cheminee en briques + chapeau enneige
    objs.append(add_box("Chalet_Chimney", (0.38, 0.38, 1.18), (0.68, -0.22, 2.46), mat=mats["brick"]))
    objs.append(add_box("Chalet_ChimneyRim", (0.46, 0.46, 0.10), (0.68, -0.22, 3.04), mat=mats["stone"]))
    objs.append(add_sphere("Chalet_ChimneySnow", 0.26, (0.68, -0.22, 3.12), scale=(1.05, 1.05, 0.46), segs=8, rings=4, mat=mats["snow"]))

    # Porte bois fonce + couronne verte + ruban rouge + auvent enneige
    objs.append(add_box("Chalet_DoorFrame", (0.58, 0.10, 0.96), (0.0, -0.94, 0.80), mat=mats["frame_white"]))
    objs.append(add_box("Chalet_DoorLeaf", (0.46, 0.08, 0.88), (0.0, -0.935, 0.78), mat=mats["timber"]))
    objs.append(add_sphere("Chalet_DoorKnob", 0.032, (0.16, -0.985, 0.74), segs=6, rings=4, mat=mats["brass"]))

    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.13, minor_radius=0.04, major_segments=10, minor_segments=5,
        location=(0.0, -0.99, 0.98), rotation=(math.pi * 0.5, 0.0, 0.0),
    )
    wreath = bpy.context.active_object
    wreath.name = "Chalet_DoorWreath"
    set_smooth(wreath)
    assign_mat(wreath, mats["pine"])
    objs.append(wreath)
    objs.append(add_box("Chalet_WreathRibbon", (0.09, 0.04, 0.07), (0.0, -1.03, 0.86), mat=mats["ribbon_red"]))
    for ang in (0.4, 1.7, 3.0, 4.3, 5.5):
        bx = 0.13 * math.cos(ang)
        bz = 0.98 + 0.13 * math.sin(ang)
        objs.append(add_sphere(f"Chalet_Berry_{ang:.1f}", 0.022, (bx, -1.03, bz), segs=5, rings=4, mat=mats["ribbon_red"]))

    objs.append(add_box("Chalet_PorchStep", (0.88, 0.44, 0.12), (0.0, -1.14, 0.24), mat=mats["stone"]))
    objs.append(add_box("Chalet_PorchRoof", (0.88, 0.56, 0.07), (0.0, -1.16, 1.38), rot=(0.24, 0.0, 0.0), mat=mats["timber"]))
    objs.append(add_box("Chalet_PorchSnow", (0.94, 0.62, 0.11), (0.0, -1.17, 1.46), rot=(0.24, 0.0, 0.0), mat=mats["snow"], bevel=0.035))

    # Fenetres a carreaux lumineuses + volets vert sapin
    add_window("Chalet_WinFrontL", (-0.74, -0.94, 0.96), 0.0, (0.44, 0.44), mats, objs, with_shutters=True)
    add_window("Chalet_WinFrontR", (0.74, -0.94, 0.96), 0.0, (0.44, 0.44), mats, objs, with_shutters=True)
    add_window("Chalet_WinAttic", (0.0, -0.94, 2.00), 0.0, (0.34, 0.34), mats, objs, with_shutters=False)
    add_window("Chalet_WinSideL", (-1.22, -0.05, 0.98), -math.pi * 0.5, (0.46, 0.44), mats, objs, with_shutters=True)
    add_window("Chalet_WinSideR", (1.22, -0.05, 0.98), math.pi * 0.5, (0.46, 0.44), mats, objs, with_shutters=True)

    # Guirlande lumineuse rouge / or / vert sous l'avant-toit
    bulb_mats = [mats["bulb_red"], mats["bulb_gold"], mats["bulb_green"]]
    for i in range(-5, 6):
        t = i / 5.0
        bx = t * 1.18
        bz = 2.42 - abs(t) * 0.88
        m = bulb_mats[(i + 5) % 3]
        objs.append(add_sphere(f"Chalet_Bulb_{i}", 0.038, (bx, -1.16, bz), segs=6, rings=4, mat=m))

    return objs


def build_sapin_materials():
    """@brief Retourne le dictionnaire de materiaux du sapin de Noel festif."""
    return {
        "trunk": make_material("SapinTrunk", "#4A2516", roughness=0.78),
        "pine": make_material("SapinPine", "#1D5C43", roughness=0.66),
        "snow": make_material("SapinSnow", "#F5F8FC", roughness=0.72),
        "gold": make_material("SapinGold", "#F0C66B", roughness=0.20, metallic=0.86),
        "red": make_material("SapinRed", "#C82333", roughness=0.24, metallic=0.35),
        "garland": make_material(
            "SapinGarland", "#FFE08A", roughness=0.2, emission_hex="#FFD263", emission_strength=2.0
        ),
        "star": make_material(
            "SapinStar", "#FFD76A", roughness=0.20, metallic=0.72, emission_hex="#FFC94D", emission_strength=2.0
        ),
    }


def offset_pt(offset, scale_val, x, y, z):
    """@brief Calcule une coordonnee decalee et mise a l'echelle."""
    return (offset[0] + x * scale_val, offset[1] + y * scale_val, offset[2] + z * scale_val)


def build_sapin_model(offset=(0.0, 0.0, 0.0), scale_val=1.0):
    """@brief Modelise le sapin de Noel a 6 etages festonnes, neige, boules rouges/or et etoile."""
    mats = build_sapin_materials()
    objs = []
    p = lambda x, y, z: offset_pt(offset, scale_val, x, y, z)

    objs.append(add_sphere("Sapin_SnowBase", 0.70 * scale_val, p(0.0, 0.0, 0.05), scale=(1.0, 1.0, 0.22), segs=12, rings=5, mat=mats["snow"]))
    objs.append(add_cylinder("Sapin_Trunk", 0.16 * scale_val, 0.64 * scale_val, p(0.0, 0.0, 0.32), verts=8, mat=mats["trunk"]))

    tiers = [
        (0.86, 1.18, 0.32, 0.88, 8),
        (1.36, 0.98, 0.26, 0.78, 8),
        (1.82, 0.80, 0.22, 0.70, 7),
        (2.24, 0.62, 0.16, 0.62, 7),
        (2.60, 0.45, 0.12, 0.54, 6),
        (2.92, 0.28, 0.02, 0.46, 6),
    ]

    for idx, (zc, rb, rt, h, flutes) in enumerate(tiers):
        cone = add_scalloped_cone(
            f"Sapin_Tier_{idx}", rb * scale_val, rt * scale_val, h * scale_val, p(0.0, 0.0, zc),
            verts=flutes * 2, flutes=flutes, flute_amp=0.10, mat=mats["pine"],
        )
        cone.rotation_euler = (0.0, 0.0, idx * 0.42)
        objs.append(cone)

        snow_cap = add_scalloped_cone(
            f"Sapin_SnowCap_{idx}",
            rb * 0.74 * scale_val,
            max(0.03, rt * 1.06) * scale_val,
            h * 0.40 * scale_val,
            p(0.0, 0.0, zc + h * 0.28),
            verts=flutes * 2,
            flutes=flutes,
            flute_amp=0.09,
            mat=mats["snow"],
        )
        snow_cap.rotation_euler = (0.0, 0.0, idx * 0.42)
        objs.append(snow_cap)

    ornament_mats = [mats["red"], mats["gold"]]
    for idx, (zc, rb, _rt, h, _fl) in enumerate(tiers[:-1]):
        count = 5 - (idx // 2)
        for k in range(count):
            ang = idx * 0.85 + k * (2.0 * math.pi / count)
            r = rb * 0.84 * scale_val
            ox = offset[0] + r * math.cos(ang)
            oy = offset[1] + r * math.sin(ang)
            oz = offset[2] + (zc - h * 0.24) * scale_val
            m = ornament_mats[(idx + k) % 2]
            objs.append(add_sphere(f"Sapin_Bauble_{idx}_{k}", (0.075 - idx * 0.005) * scale_val, (ox, oy, oz), segs=8, rings=5, mat=m))

    steps = 22
    for i in range(steps):
        t = i / (steps - 1)
        z = 0.64 + t * 2.18
        r = 1.05 * (1.0 - t * 0.80)
        ang = t * math.pi * 6.0
        bx = offset[0] + r * math.cos(ang) * scale_val
        by = offset[1] + r * math.sin(ang) * scale_val
        bz = offset[2] + z * scale_val
        objs.append(add_sphere(f"Sapin_Light_{i}", 0.036 * scale_val, (bx, by, bz), segs=6, rings=4, mat=mats["garland"]))

    star = create_star_mesh("Sapin_Star", 0.26 * scale_val, 0.11 * scale_val, 0.10 * scale_val, p(0.0, 0.0, 3.28), mat=mats["star"])
    objs.append(star)
    return objs


def build_bonhomme_materials():
    """@brief Retourne les materiaux du bonhomme de neige 3D."""
    return {
        "snow": make_material("SnowmanBody", "#F5F8FC", roughness=0.70),
        "hat_red": make_material("SnowmanHatRed", "#B9232E", roughness=0.52),
        "scarf_pine": make_material("SnowmanScarfPine", "#1B5E3F", roughness=0.58),
        "carrot": make_material("SnowmanCarrot", "#EB6B1F", roughness=0.45),
        "coal": make_material("SnowmanCoal", "#181C24", roughness=0.72),
        "twig": make_material("SnowmanTwig", "#4A2516", roughness=0.78),
    }


def build_bonhomme_model(offset=(0.0, 0.0, 0.0), scale_val=1.0):
    """@brief Modelise un vrai bonhomme de neige 3D (3 boules, bonnet rouge, echarpe verte, carotte)."""
    mats = build_bonhomme_materials()
    objs = []
    p = lambda x, y, z: offset_pt(offset, scale_val, x, y, z)

    # 3 spheres de neige (base touche Z=0)
    objs.append(add_sphere("Snowman_Bot", 0.42 * scale_val, p(0.0, 0.0, 0.40), segs=12, rings=8, mat=mats["snow"]))
    objs.append(add_sphere("Snowman_Mid", 0.31 * scale_val, p(0.0, 0.0, 0.96), segs=12, rings=8, mat=mats["snow"]))
    objs.append(add_sphere("Snowman_Head", 0.22 * scale_val, p(0.0, 0.0, 1.38), segs=12, rings=8, mat=mats["snow"]))

    # Echarpe vert sapin autour du cou + pan tombant devant (-Y)
    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.22 * scale_val, minor_radius=0.055 * scale_val,
        major_segments=12, minor_segments=6, location=p(0.0, 0.0, 1.20),
    )
    scarf = bpy.context.active_object
    scarf.name = "Snowman_Scarf"
    set_smooth(scarf)
    assign_mat(scarf, mats["scarf_pine"])
    objs.append(scarf)
    objs.append(add_box("Snowman_ScarfTail", (0.11 * scale_val, 0.05 * scale_val, 0.28 * scale_val), p(0.11, -0.22, 1.05), rot=(0.22, 0.0, -0.15), mat=mats["scarf_pine"]))

    # Bonnet du Pere Noel rouge avec bord blanc et pompon blanc
    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.20 * scale_val, minor_radius=0.05 * scale_val,
        major_segments=12, minor_segments=6, location=p(0.0, 0.0, 1.52),
    )
    brim = bpy.context.active_object
    brim.name = "Snowman_HatBrim"
    set_smooth(brim)
    assign_mat(brim, mats["snow"])
    objs.append(brim)
    hat_cone = add_cone("Snowman_HatCone", 0.20 * scale_val, 0.03 * scale_val, 0.34 * scale_val, p(0.02, 0.03, 1.68), rot=(0.18, 0.14, 0.0), verts=12, mat=mats["hat_red"])
    objs.append(hat_cone)
    objs.append(add_sphere("Snowman_Pompon", 0.065 * scale_val, p(0.07, 0.07, 1.84), segs=8, rings=5, mat=mats["snow"]))

    # Nez carotte orange vers -Y
    objs.append(add_cone("Snowman_Nose", 0.04 * scale_val, 0.005 * scale_val, 0.18 * scale_val, p(0.0, -0.28, 1.38), rot=(math.pi * 0.5, 0.0, 0.0), verts=8, mat=mats["carrot"]))

    # Yeux et boutons charbon
    objs.append(add_sphere("Snowman_EyeL", 0.028 * scale_val, p(-0.08, -0.19, 1.44), segs=6, rings=4, mat=mats["coal"]))
    objs.append(add_sphere("Snowman_EyeR", 0.028 * scale_val, p(0.08, -0.19, 1.44), segs=6, rings=4, mat=mats["coal"]))
    for idx, bz in enumerate((1.06, 0.92, 0.78)):
        objs.append(add_sphere(f"Snowman_Btn{idx}", 0.03 * scale_val, p(0.0, -0.29 - idx * 0.01, bz), segs=6, rings=4, mat=mats["coal"]))

    # Bras brindilles
    for side in (-1, 1):
        objs.append(
            add_cylinder(
                f"Snowman_Arm_{side}", 0.022 * scale_val, 0.44 * scale_val,
                p(side * 0.44, -0.04, 1.04), rot=(0.1, side * 1.05, 0.0), verts=6, mat=mats["twig"],
            )
        )
    return objs


def build_pere_noel_materials():
    """@brief Retourne les materiaux du Pere Noel et de son traineau rouge et or."""
    return {
        "red": make_material("SantaRed", "#B91C2C", roughness=0.42),
        "gold": make_material("SantaGold", "#E8BE6A", roughness=0.22, metallic=0.86),
        "white": make_material("SantaWhite", "#FFFDF9", roughness=0.68),
        "skin": make_material("SantaSkin", "#F5C6A5", roughness=0.58),
        "pine": make_material("SantaGiftPine", "#164234", roughness=0.48),
        "deer": make_material("SantaDeer", "#7D4E2D", roughness=0.66),
        "antler": make_material("SantaAntler", "#4A2516", roughness=0.72),
        "coal": make_material("SantaCoal", "#181C24", roughness=0.65),
        "rudolph": make_material("SantaRudolphNose", "#E63946", roughness=0.2, emission_hex="#FF3B4E", emission_strength=2.2),
    }


def add_reindeer(name, offset, mats, objs, is_lead=False):
    """@brief Ajoute un renne stylise oriente vers -Y."""
    ox, oy, oz = offset
    objs.append(add_box(f"{name}_Body", (0.26, 0.56, 0.24), (ox, oy, oz + 0.34), mat=mats["deer"], bevel=0.04))
    objs.append(add_box(f"{name}_Neck", (0.14, 0.14, 0.28), (ox, oy - 0.22, oz + 0.52), rot=(-0.35, 0.0, 0.0), mat=mats["deer"], bevel=0.02))
    objs.append(add_box(f"{name}_Head", (0.16, 0.26, 0.15), (ox, oy - 0.32, oz + 0.64), mat=mats["deer"], bevel=0.03))
    nose_mat = mats["rudolph"] if is_lead else mats["coal"]
    objs.append(add_sphere(f"{name}_Nose", 0.042, (ox, oy - 0.45, oz + 0.64), segs=8, rings=5, mat=nose_mat))

    # 4 pattes dynamiques au galop
    legs = [(-0.08, -0.20, 0.35), (0.08, -0.20, 0.35), (-0.08, 0.20, -0.35), (0.08, 0.20, -0.35)]
    for idx, (lx, ly, rot_x) in enumerate(legs):
        objs.append(add_cylinder(f"{name}_Leg{idx}", 0.032, 0.30, (ox + lx, oy + ly, oz + 0.16), rot=(rot_x, 0.0, 0.0), verts=6, mat=mats["deer"]))

    # Bois du renne
    for side in (-1, 1):
        objs.append(add_cylinder(f"{name}_Ant{side}", 0.016, 0.24, (ox + side * 0.08, oy - 0.24, oz + 0.80), rot=(-0.2, side * 0.38, 0.0), verts=6, mat=mats["antler"]))


def build_pere_noel_model():
    """@brief Modelise le Pere Noel 3D en manteau rouge, traineau rouge & or et 2 rennes (-Y avant)."""
    mats = build_pere_noel_materials()
    objs = []

    # Patins dores du traineau
    for side in (-1, 1):
        sx = side * 0.38
        objs.append(add_box(f"Sleigh_Runner_{side}", (0.05, 1.48, 0.05), (sx, 0.12, 0.05), mat=mats["gold"]))
        objs.append(add_box(f"Sleigh_RunnerTip_{side}", (0.05, 0.32, 0.05), (sx, -0.68, 0.14), rot=(-0.62, 0.0, 0.0), mat=mats["gold"]))
        objs.append(add_box(f"Sleigh_StrutF_{side}", (0.04, 0.05, 0.20), (sx, -0.34, 0.16), mat=mats["gold"]))
        objs.append(add_box(f"Sleigh_StrutB_{side}", (0.04, 0.05, 0.20), (sx, 0.44, 0.16), mat=mats["gold"]))

    # Caisse du traineau rouge carmin + bordure or
    objs.append(add_box("Sleigh_Base", (0.76, 1.18, 0.14), (0.0, 0.12, 0.28), mat=mats["red"], bevel=0.02))
    objs.append(add_box("Sleigh_Back", (0.78, 0.12, 0.56), (0.0, 0.66, 0.58), rot=(-0.22, 0.0, 0.0), mat=mats["red"], bevel=0.02))
    objs.append(add_box("Sleigh_Front", (0.76, 0.10, 0.38), (0.0, -0.44, 0.46), rot=(0.25, 0.0, 0.0), mat=mats["red"], bevel=0.02))
    for side in (-1, 1):
        objs.append(add_box(f"Sleigh_Side_{side}", (0.07, 1.12, 0.36), (side * 0.36, 0.12, 0.48), mat=mats["red"]))
        objs.append(add_box(f"Sleigh_Trim_{side}", (0.08, 1.16, 0.05), (side * 0.36, 0.12, 0.66), mat=mats["gold"]))

    # Sac de cadeaux a l'arriere
    objs.append(add_sphere("Santa_Sack", 0.30, (0.0, 0.42, 0.56), scale=(1.05, 0.95, 1.12), segs=10, rings=6, mat=mats["pine"]))
    objs.append(add_box("Santa_Gift1", (0.20, 0.20, 0.18), (-0.14, 0.36, 0.80), rot=(0.15, 0.2, 0.3), mat=mats["red"]))
    objs.append(add_box("Santa_Gift2", (0.18, 0.18, 0.16), (0.14, 0.44, 0.78), rot=(-0.1, -0.2, -0.4), mat=mats["gold"]))
    objs.append(add_box("Santa_Gift3", (0.16, 0.16, 0.14), (0.0, 0.28, 0.82), rot=(0.2, 0.0, 0.2), mat=mats["white"]))

    # Pere Noel au centre avant du traineau
    objs.append(add_cylinder("Santa_Torso", 0.24, 0.46, (0.0, -0.06, 0.62), verts=10, mat=mats["red"]))
    objs.append(add_cylinder("Santa_Belt", 0.248, 0.08, (0.0, -0.06, 0.54), verts=10, mat=mats["coal"]))
    objs.append(add_box("Santa_Buckle", (0.10, 0.04, 0.08), (0.0, -0.30, 0.54), mat=mats["gold"]))
    objs.append(add_sphere("Santa_Head", 0.16, (0.0, -0.06, 0.96), segs=10, rings=6, mat=mats["skin"]))
    objs.append(add_sphere("Santa_Beard", 0.15, (0.0, -0.14, 0.88), scale=(1.0, 0.75, 1.1), segs=8, rings=5, mat=mats["white"]))
    objs.append(add_cone("Santa_Hat", 0.16, 0.02, 0.30, (0.0, -0.02, 1.18), rot=(0.26, 0.0, 0.0), verts=10, mat=mats["red"]))
    objs.append(add_sphere("Santa_Pompon", 0.05, (0.0, 0.04, 1.32), segs=6, rings=4, mat=mats["white"]))

    # Rênes dorees + 2 rennes en tete
    for side in (-1, 1):
        objs.append(add_cylinder(f"Sleigh_Rein_{side}", 0.012, 1.65, (side * 0.24, -1.25, 0.58), rot=(math.pi * 0.5 + 0.08, 0.0, 0.0), verts=5, mat=mats["gold"]))

    add_reindeer("Reindeer_1", (-0.28, -1.45, 0.18), mats, objs, is_lead=False)
    add_reindeer("Reindeer_2", (0.28, -2.05, 0.26), mats, objs, is_lead=True)
    return objs


def export_glb(objs, filepath):
    """@brief Fusionne les maillages par materiau et exporte un GLB Y-up leger."""
    mesh_objs = [o for o in objs if o.type == "MESH"]
    bpy.ops.object.select_all(action="DESELECT")
    for obj in mesh_objs:
        obj.select_set(True)
    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")

    by_mat = {}
    for obj in mesh_objs:
        mat_key = obj.data.materials[0].name if obj.data.materials else "Default"
        by_mat.setdefault(mat_key, []).append(obj)

    merged = []
    for group in by_mat.values():
        bpy.ops.object.select_all(action="DESELECT")
        for obj in group:
            obj.select_set(True)
        bpy.context.view_layer.objects.active = group[0]
        if len(group) > 1:
            bpy.ops.object.join()
        merged.append(bpy.context.view_layer.objects.active)

    bpy.ops.object.select_all(action="DESELECT")
    for obj in merged:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = merged[0]
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
        export_draco_mesh_compression_enable=False,
    )


def add_area_or_point_light(name, light_type, energy, color_hex, loc, rot=(0.0, 0.0, 0.0), size=2.0):
    """@brief Ajoute une source lumineuse Blender."""
    ldata = bpy.data.lights.new(name=name, type=light_type)
    ldata.energy = energy
    ldata.color = hex_to_rgba(color_hex)[:3]
    if light_type == "AREA":
        ldata.size = size
    elif light_type == "POINT":
        ldata.shadow_soft_size = size
    lobj = bpy.data.objects.new(name, ldata)
    lobj.location = loc
    lobj.rotation_euler = rot
    bpy.context.collection.objects.link(lobj)
    return lobj


def setup_festive_world():
    """@brief Configure un ciel nuit bleu-argente lumineux pour les reflets 2.5D."""
    world = bpy.data.worlds.new("FestiveNightWorld")
    if not world.node_tree:
        world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = hex_to_rgba("#38588A")
        bg.inputs["Strength"].default_value = 1.35
    bpy.context.scene.world = world


def render_25d_webp(filepath, res_x, res_y, cam_loc, target_loc, lens_mm, warm_lights):
    """@brief Configure EEVEE transparent et rend une image WebP 2.5D lumineuse et festive."""
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.quality = 82
    scene.render.image_settings.color_mode = "RGBA"
    scene.eevee.taa_render_samples = 24
    scene.eevee.use_shadows = True

    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.view_settings.exposure = 0.55

    setup_festive_world()

    add_area_or_point_light(
        "KeyMoonSky", "AREA", 380.0, "#CBE0FF", (-4.2, -5.0, 4.8),
        rot=(math.radians(54), 0.0, math.radians(-34)), size=5.0,
    )
    add_area_or_point_light(
        "RimGold", "AREA", 320.0, "#FFE099", (4.2, 3.4, 4.2),
        rot=(math.radians(58), 0.0, math.radians(140)), size=3.8,
    )
    add_area_or_point_light(
        "FillFrontSnow", "AREA", 180.0, "#E4EEFF", (0.0, -5.8, 1.8),
        rot=(math.radians(82), 0.0, 0.0), size=5.5,
    )
    for idx, (lx, ly, lz, energy, hex_col, radius) in enumerate(warm_lights):
        add_area_or_point_light(f"Warm_{idx}", "POINT", energy, hex_col, (lx, ly, lz), size=radius)

    cam_data = bpy.data.cameras.new("RenderCam")
    cam_data.lens = lens_mm
    cam_obj = bpy.data.objects.new("RenderCam", cam_data)
    cam_obj.location = cam_loc
    direction = Vector(target_loc) - Vector(cam_loc)
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    scene.render.filepath = filepath
    bpy.ops.render.render(write_still=True)


def main():
    """@brief Point d'entree : genere les 4 GLB et les 3 WebP 2.5D."""
    os.makedirs(OUT_3D_DIR, exist_ok=True)
    os.makedirs(OUT_25D_DIR, exist_ok=True)

    # 1. Chalet 3D seul (terrain neige + rochers + chalet rouge)
    clear_scene()
    chalet_objs = build_chalet_model(include_terrain=True)
    chalet_glb = os.path.join(OUT_3D_DIR, "chalet.glb")
    export_glb(chalet_objs, chalet_glb)

    # 1b. Rendu composite 2.5D WebP pour mobile (chalet + 2 sapins + 2 bonhommes bien eclaires)
    clear_scene()
    build_chalet_model(include_terrain=True)
    build_sapin_model(offset=(-2.2, -0.35, 0.12), scale_val=0.68)
    build_sapin_model(offset=(2.15, -0.25, 0.12), scale_val=0.72)
    build_bonhomme_model(offset=(-1.42, -1.68, 0.14), scale_val=0.58)
    build_bonhomme_model(offset=(1.38, -1.62, 0.14), scale_val=0.56)
    chalet_webp = os.path.join(OUT_25D_DIR, "chalet-25d.webp")
    render_25d_webp(
        chalet_webp,
        900,
        680,
        cam_loc=(2.10, -8.80, 2.75),
        target_loc=(0.0, -0.20, 1.15),
        lens_mm=34.0,
        warm_lights=[
            (-0.74, -1.30, 0.96, 36.0, "#FFD27A", 0.35),
            (0.74, -1.30, 0.96, 36.0, "#FFD27A", 0.35),
            (0.0, -1.38, 1.25, 30.0, "#FFE099", 0.35),
        ],
    )

    # 2. Sapin 3D + rendu 2.5D WebP
    clear_scene()
    sapin_objs = build_sapin_model()
    sapin_webp = os.path.join(OUT_25D_DIR, "sapin-25d.webp")
    render_25d_webp(
        sapin_webp,
        700,
        875,
        cam_loc=(0.55, -5.65, 2.20),
        target_loc=(0.0, 0.0, 1.68),
        lens_mm=45.0,
        warm_lights=[
            (0.0, -0.5, 3.35, 32.0, "#FFD87D", 0.25),
            (-0.6, -1.4, 1.75, 24.0, "#FFCB6B", 0.45),
        ],
    )
    sapin_glb = os.path.join(OUT_3D_DIR, "sapin.glb")
    export_glb(sapin_objs, sapin_glb)

    # 3. Bonhomme de neige 3D
    clear_scene()
    bonhomme_objs = build_bonhomme_model()
    bonhomme_glb = os.path.join(OUT_3D_DIR, "bonhomme.glb")
    export_glb(bonhomme_objs, bonhomme_glb)

    # 4. Pere Noel & Traineau 3D + rendu 2.5D WebP
    clear_scene()
    santa_objs = build_pere_noel_model()
    santa_webp = os.path.join(OUT_25D_DIR, "pere-noel-25d.webp")
    render_25d_webp(
        santa_webp,
        800,
        560,
        cam_loc=(-2.95, -4.15, 1.85),
        target_loc=(0.0, -0.68, 0.58),
        lens_mm=38.0,
        warm_lights=[
            (0.32, -2.55, 0.72, 22.0, "#FF5263", 0.25),
            (-0.60, -0.90, 1.40, 26.0, "#FFE099", 0.40),
        ],
    )
    santa_glb = os.path.join(OUT_3D_DIR, "pere-noel.glb")
    export_glb(santa_objs, santa_glb)

    for path in (chalet_glb, sapin_glb, bonhomme_glb, santa_glb, chalet_webp, sapin_webp, santa_webp):
        size_kb = os.path.getsize(path) / 1024.0
        print(f"[blender-assets] {os.path.relpath(path, ROOT_DIR)} -> {size_kb:.1f} Ko")


if __name__ == "__main__":
    main()
