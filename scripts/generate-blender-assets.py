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


def add_tube_curve(name, pts, radii, segs_ring=10, mat=None):
    """@brief Construit un tube 3D organique lisse le long d'une courbe de points 3D."""
    n_pts = len(pts)
    if n_pts < 2:
        return None
    vecs = [Vector(p) for p in pts]
    tangents = []
    for i in range(n_pts):
        if i == 0:
            t = vecs[1] - vecs[0]
        elif i == n_pts - 1:
            t = vecs[-1] - vecs[-2]
        else:
            t = vecs[i + 1] - vecs[i - 1]
        if t.length < 1e-6:
            t = Vector((0.0, 0.0, 1.0))
        tangents.append(t.normalized())

    ref = Vector((1.0, 0.0, 0.0)) if abs(tangents[0].x) < 0.85 else Vector((0.0, 1.0, 0.0))
    normal = (ref - tangents[0] * ref.dot(tangents[0])).normalized()

    verts = []
    faces = []
    for i in range(n_pts):
        t = tangents[i]
        normal = normal - t * normal.dot(t)
        if normal.length < 1e-6:
            fallback = Vector((0.0, 0.0, 1.0)) if abs(t.z) < 0.85 else Vector((1.0, 0.0, 0.0))
            normal = (fallback - t * fallback.dot(t)).normalized()
        else:
            normal.normalize()
        binorm = t.cross(normal).normalized()
        r = radii[i]
        c = vecs[i]
        for s in range(segs_ring):
            ang = (2.0 * math.pi * s) / segs_ring
            offset = (normal * math.cos(ang) + binorm * math.sin(ang)) * r
            v = c + offset
            verts.append((v.x, v.y, v.z))

    for i in range(n_pts - 1):
        r0 = i * segs_ring
        r1 = (i + 1) * segs_ring
        for s in range(segs_ring):
            sn = (s + 1) % segs_ring
            faces.append((r0 + s, r0 + sn, r1 + sn, r1 + s))

    if radii[0] > 0.002:
        c0_idx = len(verts)
        verts.append((vecs[0].x, vecs[0].y, vecs[0].z))
        for s in range(segs_ring):
            sn = (s + 1) % segs_ring
            faces.append((c0_idx, sn, s))
    if radii[-1] > 0.002:
        c1_idx = len(verts)
        verts.append((vecs[-1].x, vecs[-1].y, vecs[-1].z))
        base = (n_pts - 1) * segs_ring
        for s in range(segs_ring):
            sn = (s + 1) % segs_ring
            faces.append((c1_idx, base + s, base + sn))

    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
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


def build_snow_landscape(mats, objs, wide_backdrop=False):
    """@brief Construit le terrain enneige fondu sans bord ovale dur, rochers enneiges et cadeaux."""
    rings = 9
    segs = 24
    radius_max = 4.6
    mesh = bpy.data.meshes.new("Chalet_SnowTerrainMesh")
    verts = [(0.0, 0.0, 0.11)]
    faces = []
    for r_idx in range(1, rings + 1):
        t = r_idx / rings
        rad = radius_max * t
        falloff = 0.5 * (1.0 + math.cos(math.pi * min(1.0, t)))
        for s_idx in range(segs):
            ang = (2.0 * math.pi * s_idx) / segs
            x = rad * math.cos(ang)
            y = rad * math.sin(ang) * 0.90
            ripple = 0.05 * math.sin(x * 1.2 + 0.4) * math.cos(y * 1.1)
            z = -0.04 + (0.15 + ripple) * falloff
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

    if wide_backdrop:
        # Nappe neigeuse avant + collines douces a l'horizon (zero bord droit ni disque ovale)
        sheet = add_box("Chalet_WideSnowSheet", (30.0, 13.0, 0.16), (0.0, -2.5, -0.08), mat=mats["snow"])
        objs.append(sheet)
        for idx, (hx, hy, sx, sy, sz) in enumerate([
            (-5.4, 2.8, 5.8, 3.2, 0.72),
            (5.4, 2.9, 5.8, 3.2, 0.76),
            (0.0, 3.6, 8.8, 3.4, 0.86),
            (-3.6, -4.4, 5.8, 3.0, 0.26),
            (3.8, -4.2, 5.8, 3.0, 0.24),
        ]):
            objs.append(add_sphere(f"WideHill_{idx}", 1.0, (hx, hy, -0.06), scale=(sx, sy, sz), segs=12, rings=6, mat=mats["snow"]))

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


def build_chalet_model(include_terrain=True, wide_backdrop=False):
    """@brief Modelise le chalet rouge Noel chaleureux, toit enneige, poutres et guirlande.
    @param include_terrain Inclut le terrain enneige fondu.
    @param wide_backdrop Ajoute la nappe neigeuse large pour le rendu 2.5D.
    @return Liste des objets Blender crees.
    """
    mats = build_chalet_materials()
    objs = []

    if include_terrain:
        build_snow_landscape(mats, objs, wide_backdrop=wide_backdrop)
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
    objs.append(add_box("Chalet_DoorFrame", (0.58, 0.08, 0.96), (0.0, -0.935, 0.80), mat=mats["frame_white"]))
    objs.append(add_box("Chalet_DoorLeaf", (0.46, 0.08, 0.88), (0.0, -0.955, 0.78), mat=mats["timber"]))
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
    """@brief Retourne les materiaux PBR soignes du Pere Noel, du traineau sculpte et des 2 rennes."""
    return {
        "red": make_material("SantaRed", "#B91C2C", roughness=0.38),
        "velvet": make_material("SantaVelvet", "#7A111D", roughness=0.62),
        "gold": make_material("SantaGold", "#E8BE6A", roughness=0.20, metallic=0.88),
        "white": make_material("SantaWhite", "#FFFDF9", roughness=0.72),
        "skin": make_material("SantaSkin", "#F6C2A2", roughness=0.54),
        "rosy": make_material("SantaRosy", "#E97D75", roughness=0.52),
        "pine": make_material("SantaGiftPine", "#1B5E3F", roughness=0.44),
        "sack": make_material("SantaSack", "#8C4A27", roughness=0.76),
        "wood": make_material("SantaWood", "#4A2516", roughness=0.70),
        "deer": make_material("SantaDeer", "#7E4B2B", roughness=0.58),
        "deer_cream": make_material("SantaDeerCream", "#F3E2C7", roughness=0.66),
        "antler": make_material("SantaAntler", "#DEC196", roughness=0.56),
        "coal": make_material("SantaCoal", "#151922", roughness=0.32),
        "hoof": make_material("SantaHoof", "#261B16", roughness=0.48),
        "spark": make_material("SantaEyeSpark", "#FFFFFF", roughness=0.1, emission_hex="#FFFFFF", emission_strength=1.2),
        "lantern": make_material("SantaLanternGlow", "#FFD970", roughness=0.18, emission_hex="#FFA826", emission_strength=2.8),
        "rudolph": make_material("SantaRudolphNose", "#D91429", roughness=0.20, emission_hex="#FF1A35", emission_strength=2.5),
    }


def build_sculpted_sleigh_hull(name, profile, wall_thick, mat):
    """@brief Construit une caisse de traineau courbee lisse a double paroi a partir d'un profil."""
    verts = []
    faces = []
    n = len(profile)
    # Pour chaque coupe i : 8 sommets (baie G ext, haut G ext, haut G int, fond G, fond D, haut D int, haut D ext, bas D ext)
    for (y, zb, zt, hw) in profile:
        hw_in = max(0.08, hw - wall_thick)
        zb_in = zb + wall_thick * 0.8
        ring = [
            (-hw, y, zb),
            (-hw * 1.04, y, zt),
            (-hw_in * 1.02, y, zt),
            (-hw_in * 0.92, y, zb_in),
            (hw_in * 0.92, y, zb_in),
            (hw_in * 1.02, y, zt),
            (hw * 1.04, y, zt),
            (hw, y, zb),
        ]
        verts.extend(ring)

    for i in range(n - 1):
        a = i * 8
        b = (i + 1) * 8
        for k in range(7):
            faces.append((a + k, b + k, b + k + 1, a + k + 1))
        faces.append((a + 7, b + 7, b + 0, a + 0))

    # Fermetures avant (i=0) et arriere (i=n-1) en paroi pleine courbee
    faces.extend([(0, 1, 2, 3), (0, 3, 4, 7), (4, 5, 6, 7)])
    end = (n - 1) * 8
    faces.extend([(end + 3, end + 2, end + 1, end + 0), (end + 7, end + 4, end + 3, end + 0), (end + 7, end + 6, end + 5, end + 4)])

    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    set_smooth(obj)
    assign_mat(obj, mat)
    return obj


def add_wrapped_gift(prefix, loc, size, rot, box_mat, rib_mat, objs):
    """@brief Ajoute un paquet cadeau 3D avec couvercle, rubans croises et noeud."""
    gw, gd, gh = size
    gx, gy, gz = loc
    objs.append(add_box(f"{prefix}_Box", (gw, gd, gh), (gx, gy, gz), rot=rot, mat=box_mat))
    objs.append(add_box(f"{prefix}_RibA", (gw + 0.016, 0.034, gh + 0.016), (gx, gy, gz), rot=rot, mat=rib_mat))
    objs.append(add_box(f"{prefix}_RibB", (0.034, gd + 0.016, gh + 0.016), (gx, gy, gz), rot=rot, mat=rib_mat))
    objs.append(add_sphere(f"{prefix}_Bow", 0.036, (gx, gy, gz + gh * 0.52), scale=(1.3, 0.9, 0.65), segs=6, rings=4, mat=rib_mat))


def add_sleigh_lantern(prefix, loc, mats, objs):
    """@brief Ajoute une petite lanterne chaude emissive en laiton dore a l'avant du traineau."""
    lx, ly, lz = loc
    objs.append(add_cylinder(f"{prefix}_Base", 0.048, 0.026, (lx, ly, lz - 0.06), verts=8, mat=mats["gold"]))
    objs.append(add_cylinder(f"{prefix}_Glass", 0.042, 0.095, (lx, ly, lz), verts=8, mat=mats["lantern"]))
    objs.append(add_cone(f"{prefix}_Roof", 0.062, 0.012, 0.055, (lx, ly, lz + 0.072), verts=8, mat=mats["gold"]))
    objs.append(add_sphere(f"{prefix}_Finial", 0.016, (lx, ly, lz + 0.106), segs=6, rings=4, mat=mats["gold"]))


def build_santa_torso_and_arms(mats, objs, sy):
    """@brief Modelise le buste rondelet du Pere Noel, fourrures, ceinture a boucle or et bras."""
    for side in (-1, 1):
        objs.append(add_cylinder(f"Santa_Boot_{side}", 0.076, 0.20, (side * 0.12, sy - 0.22, 0.36), rot=(0.35, 0.0, 0.0), verts=7, mat=mats["coal"]))

    objs.append(add_sphere("Santa_Belly", 0.285, (0.0, sy, 0.64), scale=(1.04, 0.96, 1.12), segs=10, rings=7, mat=mats["red"]))
    objs.append(add_sphere("Santa_Chest", 0.235, (0.0, sy + 0.01, 0.84), scale=(1.06, 0.92, 0.92), segs=10, rings=7, mat=mats["red"]))

    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.26, minor_radius=0.048, major_segments=12, minor_segments=5, location=(0.0, sy, 0.46),
    )
    hem = bpy.context.active_object
    hem.name = "Santa_CoatHemFur"
    set_smooth(hem)
    assign_mat(hem, mats["white"])
    objs.append(hem)

    objs.append(
        add_tube_curve(
            "Santa_FrontFurTrim",
            [(0.0, sy - 0.26, 0.48), (0.0, sy - 0.295, 0.68), (0.0, sy - 0.24, 0.92)],
            [0.044, 0.046, 0.048], segs_ring=6, mat=mats["white"],
        )
    )
    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.175, minor_radius=0.056, major_segments=12, minor_segments=5,
        location=(0.0, sy - 0.01, 0.96), rotation=(0.14, 0.0, 0.0),
    )
    collar = bpy.context.active_object
    collar.name = "Santa_CollarFur"
    set_smooth(collar)
    assign_mat(collar, mats["white"])
    objs.append(collar)

    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.272, minor_radius=0.036, major_segments=12, minor_segments=5,
        location=(0.0, sy, 0.63), rotation=(0.06, 0.0, 0.0),
    )
    belt = bpy.context.active_object
    belt.name = "Santa_Belt"
    set_smooth(belt)
    assign_mat(belt, mats["coal"])
    objs.append(belt)
    objs.append(add_box("Santa_BuckleOuter", (0.115, 0.036, 0.095), (0.0, sy - 0.298, 0.63), mat=mats["gold"], bevel=0.01))
    objs.append(add_box("Santa_BuckleInner", (0.062, 0.040, 0.052), (0.0, sy - 0.301, 0.63), mat=mats["coal"]))

    for side in (-1, 1):
        hx, hy, hz_hand = side * 0.18, sy - 0.40, 0.78
        objs.append(
            add_tube_curve(
                f"Santa_Arm_{side}",
                [(side * 0.23, sy - 0.01, 0.88), (side * 0.25, sy - 0.20, 0.82), (hx, hy, hz_hand)],
                [0.076, 0.068, 0.058], segs_ring=7, mat=mats["red"],
            )
        )
        bpy.ops.mesh.primitive_torus_add(
            major_radius=0.058, minor_radius=0.028, major_segments=8, minor_segments=5,
            location=(hx, hy + 0.03, hz_hand + 0.005), rotation=(math.pi * 0.45, 0.0, side * 0.2),
        )
        cuff = bpy.context.active_object
        cuff.name = f"Santa_Cuff_{side}"
        set_smooth(cuff)
        assign_mat(cuff, mats["white"])
        objs.append(cuff)
        objs.append(add_sphere(f"Santa_Mitten_{side}", 0.054, (hx, hy - 0.04, hz_hand), scale=(0.92, 1.18, 0.88), segs=7, rings=5, mat=mats["velvet"]))


def build_santa_character(mats, objs):
    """@brief Modelise le Pere Noel 3D expressif complet (corps, visage, barbe et bonnet courbe)."""
    sy = -0.05
    hz = 1.13
    build_santa_torso_and_arms(mats, objs, sy)

    objs.append(add_sphere("Santa_Head", 0.178, (0.0, sy - 0.01, hz), scale=(1.02, 0.98, 1.04), segs=10, rings=7, mat=mats["skin"]))
    for side in (-1, 1):
        objs.append(add_sphere(f"Santa_Ear_{side}", 0.038, (side * 0.176, sy + 0.01, hz - 0.01), scale=(0.65, 0.85, 1.1), segs=6, rings=4, mat=mats["skin"]))
        objs.append(add_sphere(f"Santa_Cheek_{side}", 0.046, (side * 0.105, sy - 0.155, hz - 0.025), scale=(1.1, 0.72, 0.88), segs=7, rings=5, mat=mats["rosy"]))
        objs.append(add_sphere(f"Santa_Eye_{side}", 0.024, (side * 0.064, sy - 0.172, hz + 0.032), segs=6, rings=5, mat=mats["coal"]))
        objs.append(add_sphere(f"Santa_EyeSpark_{side}", 0.008, (side * 0.057, sy - 0.193, hz + 0.040), segs=5, rings=4, mat=mats["spark"]))
        objs.append(
            add_tube_curve(
                f"Santa_Brow_{side}",
                [(side * 0.032, sy - 0.172, hz + 0.072), (side * 0.068, sy - 0.176, hz + 0.082), (side * 0.102, sy - 0.162, hz + 0.068)],
                [0.015, 0.017, 0.013], segs_ring=5, mat=mats["white"],
            )
        )
    objs.append(add_sphere("Santa_Nose", 0.038, (0.0, sy - 0.192, hz - 0.005), scale=(1.08, 0.95, 0.92), segs=7, rings=5, mat=mats["rosy"]))

    beard_lobes = [
        ("Center", (0.0, sy - 0.165, hz - 0.13), (0.145, 0.115, 0.155)),
        ("LowTip", (0.0, sy - 0.185, hz - 0.24), (0.105, 0.088, 0.115)),
        ("MidL", (-0.095, sy - 0.135, hz - 0.11), (0.095, 0.088, 0.125)),
        ("MidR", (0.095, sy - 0.135, hz - 0.11), (0.095, 0.088, 0.125)),
        ("JawL", (-0.145, sy - 0.075, hz - 0.05), (0.072, 0.078, 0.105)),
        ("JawR", (0.145, sy - 0.075, hz - 0.05), (0.072, 0.078, 0.105)),
        ("ChinL", (-0.062, sy - 0.175, hz - 0.195), (0.078, 0.074, 0.095)),
        ("ChinR", (0.062, sy - 0.175, hz - 0.195), (0.078, 0.074, 0.095)),
    ]
    for bname, bloc, bsc in beard_lobes:
        objs.append(add_sphere(f"Santa_Beard_{bname}", 1.0, bloc, scale=bsc, segs=7, rings=5, mat=mats["white"]))

    for side in (-1, 1):
        objs.append(
            add_tube_curve(
                f"Santa_Mustache_{side}",
                [(side * 0.012, sy - 0.196, hz - 0.042), (side * 0.068, sy - 0.198, hz - 0.054), (side * 0.126, sy - 0.172, hz - 0.040)],
                [0.030, 0.026, 0.014], segs_ring=6, mat=mats["white"],
            )
        )

    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.176, minor_radius=0.052, major_segments=12, minor_segments=5,
        location=(0.0, sy + 0.005, hz + 0.105), rotation=(-0.18, 0.04, 0.0),
    )
    brim = bpy.context.active_object
    brim.name = "Santa_HatBrim"
    set_smooth(brim)
    assign_mat(brim, mats["white"])
    objs.append(brim)

    objs.append(
        add_tube_curve(
            "Santa_HatCone",
            [
                (0.0, sy + 0.01, hz + 0.12), (0.02, sy + 0.06, hz + 0.25),
                (0.07, sy + 0.18, hz + 0.33), (0.13, sy + 0.31, hz + 0.29), (0.16, sy + 0.39, hz + 0.20),
            ],
            [0.168, 0.132, 0.088, 0.048, 0.020], segs_ring=9, mat=mats["red"],
        )
    )
    objs.append(add_sphere("Santa_HatPompon", 0.068, (0.17, sy + 0.41, hz + 0.18), segs=8, rings=6, mat=mats["white"]))


def add_reindeer_antlers_and_harness(name, offset, mats, objs):
    """@brief Ajoute les grands bois ramifies beiges et le harnais rouge a grelots dores."""
    ox, oy, oz = offset
    for side in (-1, 1):
        objs.append(
            add_tube_curve(
                f"{name}_AntlerMain_{side}",
                [
                    (ox + side * 0.048, oy - 0.37, oz + 0.84), (ox + side * 0.12, oy - 0.31, oz + 0.96),
                    (ox + side * 0.19, oy - 0.22, oz + 1.08), (ox + side * 0.21, oy - 0.26, oz + 1.20),
                ],
                [0.022, 0.019, 0.015, 0.007], segs_ring=5, mat=mats["antler"],
            )
        )
        objs.append(add_tube_curve(f"{name}_AntlerBrow_{side}", [(ox + side * 0.10, oy - 0.33, oz + 0.93), (ox + side * 0.13, oy - 0.43, oz + 0.98)], [0.014, 0.006], segs_ring=5, mat=mats["antler"]))
        objs.append(add_tube_curve(f"{name}_AntlerMid_{side}", [(ox + side * 0.16, oy - 0.26, oz + 1.03), (ox + side * 0.24, oy - 0.32, oz + 1.11)], [0.013, 0.006], segs_ring=5, mat=mats["antler"]))
        objs.append(add_tube_curve(f"{name}_AntlerBack_{side}", [(ox + side * 0.19, oy - 0.23, oz + 1.09), (ox + side * 0.16, oy - 0.14, oz + 1.17)], [0.012, 0.005], segs_ring=5, mat=mats["antler"]))

    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.118, minor_radius=0.024, major_segments=10, minor_segments=5,
        location=(ox, oy - 0.27, oz + 0.50), rotation=(0.68, 0.0, 0.0),
    )
    collar = bpy.context.active_object
    collar.name = f"{name}_Collar"
    set_smooth(collar)
    assign_mat(collar, mats["red"])
    objs.append(collar)

    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.172, minor_radius=0.018, major_segments=10, minor_segments=5,
        location=(ox, oy - 0.06, oz + 0.39), rotation=(math.pi * 0.5, 0.0, 0.0),
    )
    cinch = bpy.context.active_object
    cinch.name = f"{name}_Cinch"
    set_smooth(cinch)
    assign_mat(cinch, mats["red"])
    objs.append(cinch)

    for b_ang in (-0.95, -0.35, 0.35, 0.95):
        bx = ox + 0.132 * math.sin(b_ang)
        by = oy - 0.27 - 0.105 * math.cos(b_ang)
        bz = oz + 0.49 - 0.075 * math.cos(b_ang)
        objs.append(add_sphere(f"{name}_Bell_{b_ang:.2f}", 0.024, (bx, by, bz), segs=5, rings=4, mat=mats["gold"]))


def add_reindeer(name, offset, mats, objs, is_lead=False):
    """@brief Modelise un renne 3D dynamique au galop aerien (-Y avant) avec bois et grelots."""
    ox, oy, oz = offset
    objs.append(add_sphere(f"{name}_Chest", 0.172, (ox, oy - 0.17, oz + 0.38), scale=(0.90, 1.08, 1.04), segs=8, rings=6, mat=mats["deer"]))
    objs.append(add_sphere(f"{name}_Torso", 0.165, (ox, oy + 0.05, oz + 0.39), scale=(0.88, 1.55, 0.96), segs=8, rings=6, mat=mats["deer"]))
    objs.append(add_sphere(f"{name}_Rump", 0.158, (ox, oy + 0.28, oz + 0.40), scale=(0.90, 1.08, 0.98), segs=8, rings=6, mat=mats["deer"]))
    objs.append(add_sphere(f"{name}_CreamBreast", 0.132, (ox, oy - 0.28, oz + 0.35), scale=(0.74, 0.85, 0.92), segs=8, rings=5, mat=mats["deer_cream"]))
    objs.append(add_sphere(f"{name}_BellyCream", 0.120, (ox, oy + 0.04, oz + 0.30), scale=(0.68, 1.55, 0.50), segs=7, rings=5, mat=mats["deer_cream"]))
    objs.append(add_tube_curve(f"{name}_Tail", [(ox, oy + 0.41, oz + 0.44), (ox, oy + 0.49, oz + 0.52), (ox, oy + 0.52, oz + 0.59)], [0.045, 0.052, 0.018], segs_ring=6, mat=mats["white"]))

    objs.append(add_tube_curve(f"{name}_Neck", [(ox, oy - 0.22, oz + 0.43), (ox, oy - 0.31, oz + 0.58), (ox, oy - 0.37, oz + 0.72)], [0.115, 0.092, 0.076], segs_ring=8, mat=mats["deer"]))
    objs.append(add_sphere(f"{name}_Head", 0.112, (ox, oy - 0.40, oz + 0.76), scale=(0.88, 1.08, 0.96), segs=9, rings=6, mat=mats["deer"]))
    objs.append(add_tube_curve(f"{name}_Snout", [(ox, oy - 0.46, oz + 0.75), (ox, oy - 0.56, oz + 0.73), (ox, oy - 0.62, oz + 0.725)], [0.078, 0.060, 0.046], segs_ring=7, mat=mats["deer"]))
    nose_mat = mats["rudolph"] if is_lead else mats["coal"]
    objs.append(add_sphere(f"{name}_Nose", 0.048 if is_lead else 0.036, (ox, oy - 0.645, oz + 0.73), segs=8, rings=6, mat=nose_mat))

    for side in (-1, 1):
        objs.append(add_sphere(f"{name}_Eye_{side}", 0.022, (ox + side * 0.084, oy - 0.45, oz + 0.785), segs=6, rings=4, mat=mats["coal"]))
        objs.append(add_sphere(f"{name}_EyeSpark_{side}", 0.007, (ox + side * 0.092, oy - 0.465, oz + 0.793), segs=5, rings=4, mat=mats["spark"]))
        objs.append(add_tube_curve(f"{name}_Ear_{side}", [(ox + side * 0.075, oy - 0.35, oz + 0.82), (ox + side * 0.145, oy - 0.31, oz + 0.87), (ox + side * 0.185, oy - 0.28, oz + 0.89)], [0.026, 0.034, 0.010], segs_ring=5, mat=mats["deer"]))

    add_reindeer_antlers_and_harness(name, offset, mats, objs)

    for side in (-1, 1):
        fwd = 0.04 * side
        leg_pts = [(ox + side * 0.10, oy - 0.22, oz + 0.30), (ox + side * 0.105, oy - 0.36 + fwd, oz + 0.17), (ox + side * 0.095, oy - 0.20 + fwd, oz + 0.09)]
        objs.append(add_tube_curve(f"{name}_FrontLeg_{side}", leg_pts, [0.048, 0.032, 0.024], segs_ring=6, mat=mats["deer"]))
        objs.append(add_sphere(f"{name}_FrontHoof_{side}", 0.028, (ox + side * 0.095, oy - 0.17 + fwd, oz + 0.08), scale=(0.85, 1.25, 0.75), segs=6, rings=4, mat=mats["hoof"]))

        lag = -0.04 * side
        h_pts = [(ox + side * 0.10, oy + 0.27, oz + 0.34), (ox + side * 0.105, oy + 0.46 + lag, oz + 0.24), (ox + side * 0.095, oy + 0.68 + lag, oz + 0.18)]
        objs.append(add_tube_curve(f"{name}_HindLeg_{side}", h_pts, [0.056, 0.034, 0.023], segs_ring=6, mat=mats["deer"]))
        objs.append(add_sphere(f"{name}_HindHoof_{side}", 0.028, (ox + side * 0.095, oy + 0.71 + lag, oz + 0.17), scale=(0.85, 1.3, 0.75), segs=6, rings=4, mat=mats["hoof"]))


def build_pere_noel_model():
    """@brief Modelise le traineau sculpte rouge carmin & or, le Pere Noel 3D et ses 2 rennes au galop."""
    mats = build_pere_noel_materials()
    objs = []

    # 1. Caisse du traineau sculptee aux flancs courbes elegants + moulures dorees
    sleigh_profile = [
        (-0.76, 0.56, 0.76, 0.38),
        (-0.82, 0.46, 0.70, 0.41),
        (-0.68, 0.32, 0.64, 0.44),
        (-0.42, 0.25, 0.54, 0.46),
        (-0.10, 0.24, 0.50, 0.47),
        (0.24, 0.25, 0.56, 0.47),
        (0.56, 0.29, 0.72, 0.45),
        (0.82, 0.38, 0.92, 0.42),
        (0.95, 0.54, 1.04, 0.38),
    ]
    objs.append(build_sculpted_sleigh_hull("Sleigh_SculptedHull", sleigh_profile, 0.055, mats["red"]))
    objs.append(add_box("Sleigh_FloorWood", (0.76, 1.32, 0.04), (0.0, 0.06, 0.28), mat=mats["wood"]))

    # Banquette capitonnee en velours carmin fonce
    objs.append(add_box("Sleigh_SeatCushion", (0.74, 0.42, 0.11), (0.0, 0.10, 0.35), mat=mats["velvet"]))
    objs.append(add_box("Sleigh_SeatBack", (0.72, 0.11, 0.36), (0.0, 0.30, 0.54), rot=(-0.20, 0.0, 0.0), mat=mats["velvet"]))

    # Moulures et bordures dorees le long des flancs courbes + barre frontale doree
    for side in (-1, 1):
        rim_pts = [(side * hw * 1.04, y, zt + 0.012) for (y, _zb, zt, hw) in sleigh_profile]
        rim_pts.insert(0, (side * 0.37, -0.70, 0.70))
        rim_radii = [0.024] + [0.028] * len(sleigh_profile)
        objs.append(add_tube_curve(f"Sleigh_GoldRim_{side}", rim_pts, rim_radii, segs_ring=6, mat=mats["gold"]))

        relief_pts = [(side * (hw + 0.012), y, 0.5 * (zb + zt)) for (y, zb, zt, hw) in sleigh_profile[1:-1]]
        objs.append(add_tube_curve(f"Sleigh_SideMolding_{side}", relief_pts, [0.018] * len(relief_pts), segs_ring=5, mat=mats["gold"]))

    objs.append(add_cylinder("Sleigh_FrontScrollBar", 0.026, 0.78, (0.0, -0.76, 0.76), rot=(0.0, math.pi * 0.5, 0.0), verts=7, mat=mats["gold"]))

    # Longs patins metalliques dores recourbes en volute a l'avant + montants forges
    for side in (-1, 1):
        sx = side * 0.40
        runner_pts = [
            (sx, 1.06, 0.22),
            (sx, 0.86, 0.06),
            (sx, 0.45, 0.04),
            (sx, -0.52, 0.04),
            (sx, -0.82, 0.11),
            (sx, -1.00, 0.28),
            (sx, -1.05, 0.48),
            (sx, -0.96, 0.64),
            (sx, -0.82, 0.66),
            (sx, -0.76, 0.56),
            (sx, -0.84, 0.50),
        ]
        runner_radii = [0.020, 0.028, 0.030, 0.030, 0.028, 0.026, 0.024, 0.022, 0.020, 0.018, 0.024]
        objs.append(add_tube_curve(f"Sleigh_RunnerVolute_{side}", runner_pts, runner_radii, segs_ring=6, mat=mats["gold"]))

        for idx, sy_strut in enumerate((-0.44, 0.06, 0.56)):
            strut_pts = [
                (sx, sy_strut, 0.05),
                (sx * 0.98, sy_strut + 0.05 * (1 if idx == 0 else -1), 0.16),
                (sx * 0.94, sy_strut, 0.27),
            ]
            objs.append(add_tube_curve(f"Sleigh_Strut_{side}_{idx}", strut_pts, [0.022, 0.020, 0.024], segs_ring=5, mat=mats["gold"]))

    for sy_bar in (-0.44, 0.56):
        objs.append(add_cylinder(f"Sleigh_CrossBar_{sy_bar:.2f}", 0.020, 0.80, (0.0, sy_bar, 0.12), rot=(0.0, math.pi * 0.5, 0.0), verts=7, mat=mats["gold"]))

    # Petites lanternes chaudes emissives a l'avant
    for side in (-1, 1):
        add_sleigh_lantern(f"Sleigh_Lantern_{side}", (side * 0.45, -0.66, 0.72), mats, objs)

    # Grande hotte bombee a l'arriere remplie de paquets cadeaux colores avec rubans
    objs.append(add_sphere("Santa_SackBody", 0.36, (0.0, 0.54, 0.66), scale=(1.10, 0.98, 1.15), segs=9, rings=6, mat=mats["sack"]))
    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.22, minor_radius=0.026, major_segments=9, minor_segments=4,
        location=(0.0, 0.52, 0.94), rotation=(-0.12, 0.0, 0.0),
    )
    rope = bpy.context.active_object
    rope.name = "Santa_SackCord"
    set_smooth(rope)
    assign_mat(rope, mats["gold"])
    objs.append(rope)

    add_wrapped_gift("SackGift_1", (-0.17, 0.46, 0.98), (0.22, 0.22, 0.20), (0.18, 0.14, 0.28), mats["red"], mats["gold"], objs)
    add_wrapped_gift("SackGift_2", (0.16, 0.52, 0.97), (0.21, 0.20, 0.19), (-0.14, -0.18, -0.32), mats["pine"], mats["gold"], objs)
    add_wrapped_gift("SackGift_3", (0.0, 0.36, 1.02), (0.19, 0.19, 0.18), (0.22, -0.08, 0.15), mats["gold"], mats["red"], objs)
    add_wrapped_gift("SackGift_4", (-0.04, 0.68, 1.03), (0.18, 0.18, 0.17), (-0.22, 0.12, -0.18), mats["white"], mats["red"], objs)
    add_wrapped_gift("SackGift_5", (0.24, 0.35, 0.84), (0.17, 0.17, 0.16), (0.10, 0.25, 0.40), mats["red"], mats["white"], objs)

    # 2. Pere Noel 3D expressif au poste de pilotage
    build_santa_character(mats, objs)

    # 3. Attelage de 2 rennes 3D dynamiques au galop + renes fines dorees
    r1_pos = (-0.34, -1.68, 0.18)
    r2_pos = (0.32, -2.32, 0.26)
    add_reindeer("Reindeer_1", r1_pos, mats, objs, is_lead=False)
    add_reindeer("Reindeer_2", r2_pos, mats, objs, is_lead=True)

    rein_specs = [
        ("Sleigh_Rein_L", (-0.18, -0.49, 0.78), (-0.30, -1.08, 0.64), (r1_pos[0], r1_pos[1] - 0.26, r1_pos[2] + 0.50)),
        ("Sleigh_Rein_R", (0.18, -0.49, 0.78), (0.28, -1.28, 0.66), (r2_pos[0], r2_pos[1] - 0.26, r2_pos[2] + 0.50)),
        ("Sleigh_Trace_L", (-0.35, -0.78, 0.56), (-0.35, -1.25, 0.48), (r1_pos[0] + 0.10, r1_pos[1] - 0.06, r1_pos[2] + 0.40)),
        ("Sleigh_Trace_R", (0.35, -0.78, 0.56), (0.34, -1.52, 0.52), (r2_pos[0] - 0.10, r2_pos[1] - 0.06, r2_pos[2] + 0.40)),
    ]
    for rname, p0, p1, p2 in rein_specs:
        objs.append(add_tube_curve(rname, [p0, p1, p2], [0.013, 0.012, 0.013], segs_ring=5, mat=mats["gold"]))

    return objs


def export_glb(objs, filepath, group_prefixes=()):
    """@brief Fusionne les maillages par groupe logique et materiau puis exporte un GLB Y-up leger."""
    mesh_objs = [o for o in objs if o is not None and o.type == "MESH"]
    bpy.ops.object.select_all(action="DESELECT")
    for obj in mesh_objs:
        obj.select_set(True)
    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")

    by_bucket = {}
    for obj in mesh_objs:
        mat_key = obj.data.materials[0].name if obj.data.materials else "Default"
        grp = "Main"
        for pref in group_prefixes:
            if obj.name.startswith(pref):
                grp = pref
                break
        by_bucket.setdefault((grp, mat_key), []).append(obj)

    roots = {}
    for pref in group_prefixes:
        empty = bpy.data.objects.new(f"{pref}_Group", None)
        bpy.context.collection.objects.link(empty)
        roots[pref] = empty

    merged = list(roots.values())
    for (grp, mat_key), group in by_bucket.items():
        bpy.ops.object.select_all(action="DESELECT")
        for obj in group:
            obj.select_set(True)
        bpy.context.view_layer.objects.active = group[0]
        if len(group) > 1:
            bpy.ops.object.join()
        joined = bpy.context.view_layer.objects.active
        joined.name = f"{grp}_{mat_key}"
        if grp in roots:
            joined.parent = roots[grp]
        merged.append(joined)

    bpy.ops.object.select_all(action="DESELECT")
    for obj in merged:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = merged[-1]
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_texcoords=False,
        export_tangents=False,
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

    # 1b. Rendu composite 2.5D WebP pour secours basse RAM (neige integrale sans disque ovale coupe)
    clear_scene()
    build_chalet_model(include_terrain=True, wide_backdrop=True)
    build_sapin_model(offset=(-2.35, -0.35, 0.04), scale_val=0.70)
    build_sapin_model(offset=(2.30, -0.25, 0.04), scale_val=0.74)
    build_bonhomme_model(offset=(-1.42, -1.68, 0.05), scale_val=0.58)
    build_bonhomme_model(offset=(1.38, -1.62, 0.05), scale_val=0.56)
    chalet_webp = os.path.join(OUT_25D_DIR, "chalet-25d.webp")
    render_25d_webp(
        chalet_webp,
        900,
        680,
        cam_loc=(1.60, -8.60, 2.55),
        target_loc=(0.0, -0.20, 1.05),
        lens_mm=35.0,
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

    # 4. Pere Noel & Traineau 3D expert + rendu 2.5D WebP
    clear_scene()
    santa_objs = build_pere_noel_model()
    santa_webp = os.path.join(OUT_25D_DIR, "pere-noel-25d.webp")
    render_25d_webp(
        santa_webp,
        840,
        580,
        cam_loc=(-3.55, -4.55, 1.88),
        target_loc=(0.0, -0.92, 0.64),
        lens_mm=37.0,
        warm_lights=[
            (0.32, -2.98, 0.98, 28.0, "#FF4255", 0.25),
            (-0.55, -0.70, 0.85, 26.0, "#FFD67A", 0.35),
            (-0.85, -1.10, 1.65, 32.0, "#FFE4A3", 0.45),
        ],
    )
    santa_glb = os.path.join(OUT_3D_DIR, "pere-noel.glb")
    export_glb(santa_objs, santa_glb, group_prefixes=("Reindeer_1", "Reindeer_2"))

    for path in (chalet_glb, sapin_glb, bonhomme_glb, santa_glb, chalet_webp, sapin_webp, santa_webp):
        size_kb = os.path.getsize(path) / 1024.0
        print(f"[blender-assets] {os.path.relpath(path, ROOT_DIR)} -> {size_kb:.1f} Ko")


if __name__ == "__main__":
    main()
