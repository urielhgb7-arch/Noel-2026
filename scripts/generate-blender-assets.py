"""@file generate-blender-assets.py
@brief Genere les modeles 3D GLB (chalet.glb, sapin.glb) et les rendus 2.5D
transparents WebP (chalet-25d.webp, sapin-25d.webp) via Blender 5.3 CLI.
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


def make_material(name, hex_color, roughness=0.65, metallic=0.0, emission_hex=None, emission_strength=0.0):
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
    """@brief Cree une boite dimensionnee et optionnellement chanfreinee (1 segment leger)."""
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


def add_cylinder(name, radius, depth, loc, rot=(0.0, 0.0, 0.0), verts=12, mat=None, smooth=True):
    """@brief Cree un cylindre lisse."""
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    if smooth:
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


def add_scalloped_cone(name, radius_bottom, radius_top, height, loc, verts=24, flutes=7, flute_amp=0.08, mat=None):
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
    """@brief Retourne le dictionnaire de materiaux du chalet de Noel."""
    return {
        "snow": make_material("ChaletSnow", "#F4F1EA", roughness=0.76),
        "wall": make_material("ChaletWall", "#8B3A24", roughness=0.68),
        "log": make_material("ChaletLog", "#5E3824", roughness=0.72),
        "timber": make_material("ChaletTimber", "#2F1B12", roughness=0.70),
        "stone": make_material("ChaletStone", "#344156", roughness=0.82),
        "roof": make_material("ChaletRoof", "#213044", roughness=0.64),
        "brick": make_material("ChaletBrick", "#7A3425", roughness=0.78),
        "window_glow": make_material(
            "ChaletWindowGlow", "#FFCB6B", roughness=0.22, emission_hex="#FFB84D", emission_strength=1.45
        ),
        "bulb_gold": make_material(
            "ChaletBulbGold", "#FFE28A", roughness=0.2, emission_hex="#FFD05B", emission_strength=1.9
        ),
        "brass": make_material("ChaletBrass", "#E8BE6A", roughness=0.25, metallic=0.85),
        "pine": make_material("ChaletWreath", "#1B4D3E", roughness=0.72),
        "berry": make_material("ChaletBerry", "#C44B2B", roughness=0.35),
        "ivory": make_material("ChaletGiftIvory", "#F6EFE2", roughness=0.38),
        "gift_pine": make_material("ChaletGiftPine", "#1D4237", roughness=0.42),
    }


def add_window(name, loc, rot_z, size, mats, objs):
    """@brief Ajoute une fenetre a carreaux lumineuse (croisillons devant le vitrage)."""
    w, h = size
    group_parent = bpy.data.objects.new(name, None)
    group_parent.location = loc
    group_parent.rotation_euler = (0.0, 0.0, rot_z)
    bpy.context.collection.objects.link(group_parent)
    objs.append(group_parent)

    # En repere local, l'exterieur pointe vers -Y
    parts = [
        add_box(f"{name}_Glass", (w * 0.88, 0.04, h * 0.88), (0.0, 0.0, 0.0), mat=mats["window_glow"]),
        add_box(f"{name}_Top", (w + 0.06, 0.08, 0.055), (0.0, -0.02, h * 0.5), mat=mats["timber"]),
        add_box(f"{name}_Bot", (w + 0.09, 0.11, 0.06), (0.0, -0.03, -h * 0.5), mat=mats["timber"]),
        add_box(f"{name}_Left", (0.055, 0.08, h), (-w * 0.48, -0.02, 0.0), mat=mats["timber"]),
        add_box(f"{name}_Right", (0.055, 0.08, h), (w * 0.48, -0.02, 0.0), mat=mats["timber"]),
        add_box(f"{name}_MullV", (0.042, 0.05, h * 0.90), (0.0, -0.026, 0.0), mat=mats["timber"]),
        add_box(f"{name}_MullH", (w * 0.90, 0.05, 0.042), (0.0, -0.026, 0.0), mat=mats["timber"]),
        add_sphere(
            f"{name}_SillSnow", 0.055, (0.0, -0.065, -h * 0.5 + 0.032),
            scale=(w * 7.8, 0.95, 0.55), segs=7, rings=4, mat=mats["snow"],
        ),
    ]
    for p in parts:
        p.parent = group_parent
        objs.append(p)


def build_snow_landscape(mats, objs):
    """@brief Construit le terrain enneige vallonne, les congeres, mini-sapins et cadeaux 3D."""
    # Terrain vallonne circulaire basse densite autour du chalet
    rings = 10
    segs = 20
    radius_max = 3.9
    mesh = bpy.data.meshes.new("Chalet_SnowTerrainMesh")
    verts = [(0.0, 0.0, 0.14)]
    faces = []
    for r_idx in range(1, rings + 1):
        t = r_idx / rings
        rad = radius_max * t
        for s_idx in range(segs):
            ang = (2.0 * math.pi * s_idx) / segs
            x = rad * math.cos(ang)
            y = rad * math.sin(ang) * 0.84
            # Plateau doux sous le chalet puis vallons et bord tombant
            if rad < 1.55:
                z = 0.12 + 0.02 * math.sin(x * 1.4)
            elif rad < 3.35:
                hill = 0.18 * math.sin(x * 1.15 + 0.4) * math.cos(y * 1.1) + 0.12 * math.cos(ang * 3.0)
                z = 0.10 + hill * (1.0 - max(0.0, (rad - 2.9) / 0.8))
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

    # Congeres douces autour de l'allee et des cotes
    drifts = [
        ("Drift_L", (-1.78, -1.12, 0.01), (1.15, 0.80, 0.20)),
        ("Drift_R", (1.80, -1.04, 0.01), (1.18, 0.84, 0.21)),
        ("Drift_Back", (0.15, 1.50, 0.04), (1.90, 0.90, 0.26)),
    ]
    for dname, dloc, dscale in drifts:
        objs.append(add_sphere(dname, 1.0, dloc, scale=dscale, segs=10, rings=5, mat=mats["snow"]))

    # Petits sapins enneiges de part et d'autre du chalet
    mini_pines = [
        ("MiniPine_L1", (-2.15, -0.35, 0.12), 0.78),
        ("MiniPine_L2", (-1.72, 0.92, 0.14), 0.92),
        ("MiniPine_R1", (2.18, -0.25, 0.12), 0.82),
        ("MiniPine_R2", (1.76, 1.02, 0.14), 0.70),
    ]
    for pname, (px, py, pz), ps in mini_pines:
        objs.append(add_cylinder(f"{pname}_Trunk", 0.06 * ps, 0.28 * ps, (px, py, pz + 0.14 * ps), verts=6, mat=mats["log"]))
        for t_idx, (tz, rb, h) in enumerate(((0.46, 0.44, 0.56), (0.80, 0.30, 0.46))):
            objs.append(
                add_scalloped_cone(
                    f"{pname}_Tier{t_idx}", rb * ps, 0.04 * ps, h * ps,
                    (px, py, pz + tz * ps), verts=10, flutes=5, flute_amp=0.09, mat=mats["pine"],
                )
            )
            objs.append(
                add_scalloped_cone(
                    f"{pname}_Snow{t_idx}", rb * 0.70 * ps, 0.05 * ps, h * 0.38 * ps,
                    (px, py, pz + (tz + h * 0.28) * ps), verts=10, flutes=5, flute_amp=0.08, mat=mats["snow"],
                )
            )

    # 3 cadeaux 3D pres du perron
    gifts = [
        ("ChaletGift_1", (-0.58, -1.28, 0.24), (0.28, 0.28, 0.24), 0.24, mats["berry"], mats["brass"]),
        ("ChaletGift_2", (0.56, -1.26, 0.22), (0.24, 0.24, 0.20), -0.32, mats["gift_pine"], mats["brass"]),
        ("ChaletGift_3", (0.78, -1.04, 0.20), (0.20, 0.20, 0.16), 0.18, mats["ivory"], mats["berry"]),
    ]
    for gname, (gx, gy, gz), (gw, gd, gh), grot, box_mat, rib_mat in gifts:
        objs.append(add_box(f"{gname}_Box", (gw, gd, gh), (gx, gy, gz), rot=(0.0, 0.0, grot), mat=box_mat))
        objs.append(add_box(f"{gname}_Lid", (gw + 0.03, gd + 0.03, 0.045), (gx, gy, gz + gh * 0.5), rot=(0.0, 0.0, grot), mat=box_mat))
        objs.append(add_box(f"{gname}_RibA", (gw + 0.038, 0.04, gh + 0.052), (gx, gy, gz + 0.012), rot=(0.0, 0.0, grot), mat=rib_mat))
        objs.append(add_box(f"{gname}_RibB", (0.04, gd + 0.038, gh + 0.052), (gx, gy, gz + 0.012), rot=(0.0, 0.0, grot), mat=rib_mat))
        objs.append(add_sphere(f"{gname}_Bow", 0.042, (gx, gy, gz + gh * 0.5 + 0.042), scale=(1.35, 0.85, 0.65), segs=6, rings=4, mat=rib_mat))


def build_chalet_model():
    """@brief Modelise le chalet de Noel chaleureux, paysage neige et cadeaux 3D."""
    mats = build_chalet_materials()
    objs = []

    build_snow_landscape(mats, objs)
    objs.append(add_box("Chalet_StonePlinth", (2.54, 1.96, 0.26), (0.0, 0.0, 0.22), mat=mats["stone"], bevel=0.02))

    # Corps principal en bois chaud + rondins horizontaux
    objs.append(add_box("Chalet_MainBody", (2.42, 1.86, 1.32), (0.0, 0.0, 0.98), mat=mats["wall"]))
    for z in (0.48, 0.72, 0.96, 1.20, 1.44):
        objs.append(add_box(f"Chalet_LogTrim_{z:.2f}", (2.46, 1.90, 0.055), (0.0, 0.0, z), mat=mats["log"]))

    # Pignons triangulaires avant/arriere
    gable_mesh = bpy.data.meshes.new("Chalet_GableMesh")
    hw, hd, z0, ztop = 1.21, 0.93, 1.62, 2.52
    g_verts = [
        (-hw, -hd, z0), (hw, -hd, z0), (0.0, -hd, ztop),
        (-hw, hd, z0), (hw, hd, z0), (0.0, hd, ztop),
    ]
    g_faces = [(0, 1, 2), (5, 4, 3), (0, 2, 5, 3), (1, 4, 5, 2), (0, 3, 4, 1)]
    gable_mesh.from_pydata(g_verts, [], g_faces)
    gable_mesh.update()
    gable_obj = bpy.data.objects.new("Chalet_Gable", gable_mesh)
    bpy.context.collection.objects.link(gable_obj)
    assign_mat(gable_obj, mats["wall"])
    objs.append(gable_obj)

    # Grand toit pentu + couche de neige bombee qui deborde
    slope_len = 1.72
    slope_angle = math.atan2(ztop - z0, hw)
    for side in (-1, 1):
        cx = side * 0.68
        cz = 2.04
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
                (slope_len + 0.14, 2.44, 0.18),
                (cx + side * 0.02, 0.0, cz + 0.11),
                rot=(0.0, rot_y, 0.0),
                mat=mats["snow"],
                bevel=0.055,
            )
        )

    # Faite neigeux ajuste sans depasser en bout
    objs.append(add_cylinder("Chalet_RoofRidgeSnow", 0.13, 2.38, (0.0, 0.0, 2.57), rot=(math.pi * 0.5, 0.0, 0.0), verts=10, mat=mats["snow"]))

    # Coussins de neige souples le long des gouttieres
    for side in (-1, 1):
        ex = side * 1.38
        ez = 1.49
        for iy in range(-3, 4):
            r = 0.11 if iy % 2 == 0 else 0.095
            objs.append(add_sphere(f"Chalet_EaveSnow_{side}_{iy}", r, (ex, iy * 0.34, ez), scale=(0.95, 1.9, 0.75), segs=6, rings=4, mat=mats["snow"]))

    # Cheminee en briques + capuchon neige
    objs.append(add_box("Chalet_Chimney", (0.36, 0.36, 1.15), (0.68, -0.22, 2.45), mat=mats["brick"]))
    objs.append(add_box("Chalet_ChimneyRim", (0.44, 0.44, 0.10), (0.68, -0.22, 3.01), mat=mats["stone"]))
    objs.append(add_sphere("Chalet_ChimneySnow", 0.25, (0.68, -0.22, 3.09), scale=(1.05, 1.05, 0.46), segs=8, rings=5, mat=mats["snow"]))

    # Porte en bois + couronne verte + auvent enneige
    objs.append(add_box("Chalet_DoorFrame", (0.58, 0.10, 0.96), (0.0, -0.94, 0.80), mat=mats["timber"]))
    objs.append(add_box("Chalet_DoorLeaf", (0.46, 0.08, 0.88), (0.0, -0.935, 0.78), mat=mats["log"]))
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
    for ang in (0.4, 1.7, 3.0, 4.3, 5.5):
        bx = 0.13 * math.cos(ang)
        bz = 0.98 + 0.13 * math.sin(ang)
        objs.append(add_sphere(f"Chalet_Berry_{ang:.1f}", 0.022, (bx, -1.03, bz), segs=5, rings=4, mat=mats["berry"]))

    objs.append(add_box("Chalet_PorchStep", (0.86, 0.42, 0.12), (0.0, -1.12, 0.24), mat=mats["stone"]))
    objs.append(add_box("Chalet_PorchRoof", (0.86, 0.54, 0.07), (0.0, -1.16, 1.38), rot=(0.24, 0.0, 0.0), mat=mats["timber"]))
    objs.append(add_box("Chalet_PorchSnow", (0.92, 0.60, 0.10), (0.0, -1.17, 1.45), rot=(0.24, 0.0, 0.0), mat=mats["snow"], bevel=0.035))

    # Fenetres avant, pignon et cotes (rotation_z orientee vers l'exterieur -Y)
    add_window("Chalet_WinFrontL", (-0.72, -0.94, 0.94), 0.0, (0.46, 0.44), mats, objs)
    add_window("Chalet_WinFrontR", (0.72, -0.94, 0.94), 0.0, (0.46, 0.44), mats, objs)
    add_window("Chalet_WinAttic", (0.0, -0.94, 1.98), 0.0, (0.34, 0.34), mats, objs)
    add_window("Chalet_WinSideL", (-1.22, -0.10, 0.98), -math.pi * 0.5, (0.48, 0.44), mats, objs)
    add_window("Chalet_WinSideR", (1.22, -0.10, 0.98), math.pi * 0.5, (0.48, 0.44), mats, objs)

    # Ampoules dorees sous l'avant-toit
    for i in range(-4, 5):
        t = i / 4.0
        bx = t * 1.12
        bz = 2.40 - abs(t) * 0.85
        objs.append(add_sphere(f"Chalet_Bulb_{i}", 0.036, (bx, -1.14, bz), segs=6, rings=4, mat=mats["bulb_gold"]))

    return objs


def build_sapin_materials():
    """@brief Retourne le dictionnaire de materiaux du sapin de Noel."""
    return {
        "trunk": make_material("SapinTrunk", "#4A2C1D", roughness=0.82),
        "pine": make_material("SapinPine", "#1B4D3E", roughness=0.72),
        "snow": make_material("SapinSnow", "#F4F2EE", roughness=0.75),
        "gold": make_material("SapinGold", "#F0C667", roughness=0.20, metallic=0.86),
        "copper": make_material("SapinCopper", "#C44B2B", roughness=0.26, metallic=0.58),
        "ivory": make_material("SapinIvory", "#F6EFE2", roughness=0.35, metallic=0.15),
        "garland": make_material(
            "SapinGarland", "#FFE08A", roughness=0.2, emission_hex="#FFD263", emission_strength=1.75
        ),
        "star": make_material(
            "SapinStar", "#FFD76A", roughness=0.20, metallic=0.72, emission_hex="#FFC94D", emission_strength=1.65
        ),
    }


def build_sapin_model():
    """@brief Modélise le sapin de Noël multi-etages enneige et retourne la liste des objets."""
    mats = build_sapin_materials()
    objs = []

    objs.append(add_sphere("Sapin_SnowBase", 0.70, (0.0, 0.0, 0.05), scale=(1.0, 1.0, 0.22), segs=14, rings=6, mat=mats["snow"]))
    objs.append(add_cylinder("Sapin_Trunk", 0.16, 0.64, (0.0, 0.0, 0.32), verts=10, mat=mats["trunk"]))

    # 6 etages festonnes + neige posee dessus sans debord disgracieux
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
            f"Sapin_Tier_{idx}", rb, rt, h, (0.0, 0.0, zc), verts=flutes * 3, flutes=flutes, flute_amp=0.10, mat=mats["pine"]
        )
        cone.rotation_euler = (0.0, 0.0, idx * 0.42)
        objs.append(cone)

        snow_cap = add_scalloped_cone(
            f"Sapin_SnowCap_{idx}",
            rb * 0.74,
            max(0.03, rt * 1.06),
            h * 0.42,
            (0.0, 0.0, zc + h * 0.27),
            verts=flutes * 3,
            flutes=flutes,
            flute_amp=0.09,
            mat=mats["snow"],
        )
        snow_cap.rotation_euler = (0.0, 0.0, idx * 0.42)
        objs.append(snow_cap)

    # Boules dorees, cuivre et ivoire
    ornament_mats = [mats["gold"], mats["copper"], mats["ivory"]]
    for idx, (zc, rb, _rt, h, _fl) in enumerate(tiers[:-1]):
        count = 5 - (idx // 2)
        for k in range(count):
            ang = idx * 0.85 + k * (2.0 * math.pi / count)
            r = rb * 0.84
            ox = r * math.cos(ang)
            oy = r * math.sin(ang)
            oz = zc - h * 0.26
            m = ornament_mats[(idx + k) % len(ornament_mats)]
            objs.append(add_sphere(f"Sapin_Bauble_{idx}_{k}", 0.072 - idx * 0.005, (ox, oy, oz), segs=8, rings=6, mat=m))

    # Guirlande lumineuse discrete
    steps = 24
    for i in range(steps):
        t = i / (steps - 1)
        z = 0.62 + t * 2.18
        r = 1.05 * (1.0 - t * 0.80)
        ang = t * math.pi * 6.0
        bx = r * math.cos(ang)
        by = r * math.sin(ang)
        objs.append(add_sphere(f"Sapin_Light_{i}", 0.034, (bx, by, z), segs=7, rings=5, mat=mats["garland"]))

    objs.append(create_star_mesh("Sapin_Star", 0.25, 0.10, 0.10, (0.0, 0.0, 3.28), mat=mats["star"]))
    return objs


def export_glb(objs, filepath):
    """@brief Fusionne les maillages par materiau et exporte un GLB Y-up ultra-leger."""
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


def setup_night_world():
    """@brief Configure un monde nuit etoilee bleu-nuit discret pour les reflets et l'ambiant."""
    world = bpy.data.worlds.new("NightWorld")
    if not world.node_tree:
        world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = hex_to_rgba("#182C4C")
        bg.inputs["Strength"].default_value = 0.95
    bpy.context.scene.world = world


def render_25d_webp(filepath, res_x, res_y, cam_loc, target_loc, lens_mm, warm_lights):
    """@brief Configure EEVEE transparent et rend une image WebP 2.5D haute qualite."""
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
    scene.view_settings.exposure = 0.25

    setup_night_world()

    add_area_or_point_light(
        "KeyNightBlue", "AREA", 240.0, "#8EB8F2", (-4.2, -4.5, 4.4),
        rot=(math.radians(56), 0.0, math.radians(-38)), size=4.0,
    )
    add_area_or_point_light(
        "RimGold", "AREA", 260.0, "#FFD88A", (4.0, 3.6, 4.0),
        rot=(math.radians(60), 0.0, math.radians(140)), size=3.2,
    )
    add_area_or_point_light(
        "FillCool", "AREA", 90.0, "#6E8EC9", (0.0, -5.4, 1.5),
        rot=(math.radians(82), 0.0, 0.0), size=5.0,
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
    """@brief Point d'entree : genere chalet.glb, sapin.glb, chalet-25d.webp et sapin-25d.webp."""
    os.makedirs(OUT_3D_DIR, exist_ok=True)
    os.makedirs(OUT_25D_DIR, exist_ok=True)

    # 1. Chalet 3D + rendu 2.5D WebP (export_glb fusionne les maillages apres le rendu)
    clear_scene()
    chalet_objs = build_chalet_model()
    chalet_webp = os.path.join(OUT_25D_DIR, "chalet-25d.webp")
    render_25d_webp(
        chalet_webp,
        880,
        704,
        cam_loc=(2.35, -8.35, 2.80),
        target_loc=(0.0, 0.0, 1.22),
        lens_mm=34.0,
        warm_lights=[
            (-0.72, -1.25, 0.95, 24.0, "#FFCB6B", 0.35),
            (0.72, -1.25, 0.95, 24.0, "#FFCB6B", 0.35),
            (0.0, -1.32, 1.25, 20.0, "#FFD88A", 0.30),
        ],
    )
    chalet_glb = os.path.join(OUT_3D_DIR, "chalet.glb")
    export_glb(chalet_objs, chalet_glb)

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
            (0.0, -0.5, 3.35, 24.0, "#FFD87D", 0.25),
            (-0.6, -1.4, 1.75, 16.0, "#FFCB6B", 0.45),
        ],
    )
    sapin_glb = os.path.join(OUT_3D_DIR, "sapin.glb")
    export_glb(sapin_objs, sapin_glb)

    for path in (chalet_glb, sapin_glb, chalet_webp, sapin_webp):
        size_kb = os.path.getsize(path) / 1024.0
        print(f"[blender-assets] {os.path.relpath(path, ROOT_DIR)} -> {size_kb:.1f} Ko")


if __name__ == "__main__":
    main()
