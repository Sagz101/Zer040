import bpy
import math
import os
from mathutils import Vector

OUT = os.path.join(os.getcwd(), "public", "models", "blender-authored")
os.makedirs(OUT, exist_ok=True)

def clear_scene():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for datablocks in (bpy.data.materials, bpy.data.meshes, bpy.data.curves):
        pass

def mat(name, color, metallic=0.0, roughness=0.5, alpha=1.0, emission=None):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color, alpha)
    m.use_nodes = True
    bs = m.node_tree.nodes.get("Principled BSDF")
    bs.inputs["Base Color"].default_value = (*color, alpha)
    bs.inputs["Metallic"].default_value = metallic
    bs.inputs["Roughness"].default_value = roughness
    if alpha < 1:
        m.blend_method = "BLEND"
        bs.inputs["Alpha"].default_value = alpha
    if emission:
        bs.inputs["Emission Color"].default_value = (*emission, 1)
        bs.inputs["Emission Strength"].default_value = 0.35
    return m

WHITE = mat("Fleet | ceramic white", (0.88,0.9,0.91), 0.22, 0.27)
NAVY = mat("Fleet | deep Malawi blue", (0.025,0.075,0.19), 0.18, 0.34)
BLUE = mat("Fleet | signal blue", (0.03,0.2,0.78), 0.15, 0.28)
YELLOW = mat("Fleet | road safety amber", (1.0,0.68,0.025), 0.08, 0.32)
BLACK = mat("Fleet | graphite trim", (0.025,0.032,0.04), 0.25, 0.62)
RUBBER = mat("Fleet | tyre rubber", (0.012,0.014,0.018), 0.0, 0.88)
ALLOY = mat("Fleet | brushed alloy", (0.46,0.52,0.58), 0.78, 0.26)
GLASS = mat("Fleet | laminated blue glass", (0.12,0.32,0.43), 0.32, 0.12, 0.46)
RED = mat("Fleet | rear lamps", (0.65,0.018,0.012), 0.1, 0.25, emission=(0.4,0.01,0.0))
LED = mat("Fleet | emergency LED", (0.01,0.16,1.0), 0.05, 0.2, emission=(0.01,0.1,1.0))
DARK = mat("Aircraft | graphite", (0.07,0.09,0.11), 0.68, 0.34)
HELIWHITE = mat("Aircraft | ivory composite", (0.83,0.84,0.8), 0.18, 0.34)
HELIBLUE = mat("Aircraft | dark blue livery", (0.025,0.09,0.24), 0.22, 0.32)
HELIBLACK = mat("Aircraft | glazing", (0.025,0.11,0.17), 0.42, 0.1, 0.42)
SEAT = mat("Aircraft | charcoal upholstery", (0.08,0.1,0.12), 0.0, 0.88)
SCREEN = mat("Aircraft | avionics glass", (0.02,0.23,0.29), 0.12, 0.18, emission=(0.01,0.24,0.3))
CONCRETE = mat("Architecture | warm concrete", (0.55,0.53,0.48), 0.08, 0.82)
LIMESTONE = mat("Architecture | pale limestone", (0.78,0.74,0.65), 0.02, 0.74)
ARCHGLASS = mat("Architecture | blue curtain wall", (0.035,0.19,0.27), 0.48, 0.16)
ARCHMETAL = mat("Architecture | dark bronze metal", (0.13,0.16,0.17), 0.72, 0.3)
ROOF = mat("Architecture | roof membrane", (0.12,0.15,0.16), 0.22, 0.68)
GREEN = mat("Architecture | landscaped green", (0.12,0.25,0.12), 0.0, 0.95)

def finish(obj, material, bevel=0.0):
    if material: obj.data.materials.append(material)
    if bevel and obj.type == "MESH":
        mod = obj.modifiers.new("Manufactured edge radii", "BEVEL")
        mod.width = bevel
        mod.segments = 3
        mod.limit_method = "ANGLE"
        norm = obj.modifiers.new("Weighted corner normals", "WEIGHTED_NORMAL")
    return obj

def cube(name, loc, scale, material, bevel=0.04, parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o=bpy.context.object; o.name=name; o.dimensions=scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    finish(o, material, min(bevel, min(scale)*0.22) if bevel else 0)
    if parent: o.parent=parent
    return o

def uv(name, loc, scale, material, parent=None, segments=24, rings=16):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=rings, location=loc)
    o=bpy.context.object; o.name=name; o.scale=scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    finish(o, material)
    if parent: o.parent=parent
    return o

def cyl(name, loc, radius, depth, material, axis="Z", parent=None, vertices=24):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=loc)
    o=bpy.context.object; o.name=name
    if axis=="Y": o.rotation_euler[0]=math.pi/2
    elif axis=="X": o.rotation_euler[1]=math.pi/2
    finish(o, material, 0.012)
    if parent: o.parent=parent
    return o

def curve(name, points, bevel, material, parent=None):
    c=bpy.data.curves.new(name, "CURVE"); c.dimensions="3D"; c.bevel_depth=bevel; c.bevel_resolution=3
    sp=c.splines.new("POLY"); sp.points.add(len(points)-1)
    for p,co in zip(sp.points,points): p.co=(*co,1)
    o=bpy.data.objects.new(name,c); bpy.context.collection.objects.link(o); finish(o,material)
    if parent: o.parent=parent
    return o

def text_obj(body, loc, size, material, parent, side=1):
    c=bpy.data.curves.new("Fleet identity typography", "FONT"); c.body=body; c.size=size; c.extrude=0.001; c.align_x="CENTER"
    o=bpy.data.objects.new(body,c); bpy.context.collection.objects.link(o); o.location=loc
    o.rotation_euler[1]=math.pi/2 if side>0 else -math.pi/2
    finish(o,material)
    o.parent=parent
    return o

def wheel(parent, x, y, z, radius=0.43, width=0.25):
    cyl("All-terrain tyre", (x,y,z), radius, width, RUBBER, "X", parent, 32)
    for side in (-1,1):
        xx=x+side*(width/2+0.012)
        cyl("Machined alloy rim", (xx,y,z), radius*0.63, 0.026, ALLOY, "X", parent, 24)
        cyl("Hub cap", (xx+side*0.018,y,z), radius*0.23, 0.03, BLACK, "X", parent, 16)
        for n in range(8):
            a=2*math.pi*n/8
            cyl("Wheel lug", (xx+side*0.035,y+math.cos(a)*radius*0.42,z+math.sin(a)*radius*0.42), radius*0.045, 0.025, ALLOY, "X", parent, 8)
    # Raised all-terrain tread is combined into one mesh per tyre to avoid hundreds of draw calls.
    tread_vertices=[]; tread_faces=[]
    for n in range(24):
        a=2*math.pi*n/24
        ca=math.cos(a); sa=math.sin(a)
        for band in (-1,0,1):
            cx=x+band*width*0.28; cy=y+ca*(radius+0.008); cz=z+sa*(radius+0.008)
            hx=width*0.115; hy=0.0375; hz=0.0225
            base=len(tread_vertices)
            for dx,dy,dz in [(-hx,-hy,-hz),(hx,-hy,-hz),(hx,hy,-hz),(-hx,hy,-hz),(-hx,-hy,hz),(hx,-hy,hz),(hx,hy,hz),(-hx,hy,hz)]:
                tread_vertices.append((cx+dx,cy+dy*ca-dz*sa,cz+dy*sa+dz*ca))
            tread_faces.extend([(base+0,base+3,base+2,base+1),(base+4,base+5,base+6,base+7),(base+0,base+1,base+5,base+4),(base+1,base+2,base+6,base+5),(base+2,base+3,base+7,base+6),(base+3,base+0,base+4,base+7)])
    tread_mesh=bpy.data.meshes.new("All-terrain tyre tread mesh")
    tread_mesh.from_pydata(tread_vertices,[],tread_faces); tread_mesh.materials.append(RUBBER); tread_mesh.update()
    tread_obj=bpy.data.objects.new("All-terrain tyre tread",tread_mesh); bpy.context.collection.objects.link(tread_obj); tread_obj.parent=parent

def make_pickup():
    root=bpy.data.objects.new("Malawi Police 990 | hero double cab 4x4",None); bpy.context.collection.objects.link(root)
    # local geometry uses front toward negative Y, matching the game vehicle convention
    cube("Ladder chassis",(0,0,0.62),(1.72,4.35,0.24),BLACK,0.07,root)
    cube("Double cab lower body",(0,-0.68,1.0),(1.92,2.0,0.66),WHITE,0.16,root)
    cube("Sculpted bonnet",(0,-1.82,1.08),(1.9,1.05,0.46),WHITE,0.13,root)
    cube("Rear canopy body",(0,1.42,1.2),(1.9,1.62,1.03),WHITE,0.12,root)
    cube("Canopy navy identity band",(0,1.42,1.18),(1.94,1.66,0.24),NAVY,0.035,root)
    # Cab greenhouse with separate windscreen, rear glass and side glazing
    cube("Cab roof",(0,-0.55,2.02),(1.78,1.42,0.16),WHITE,0.09,root)
    cube("Windscreen",(0,-1.48,1.55),(1.58,0.035,0.68),GLASS,0.025,root)
    cube("Rear cab glass",(0,0.22,1.55),(1.52,0.035,0.58),GLASS,0.02,root)
    for side in (-1,1):
        x=side*0.974
        cube("Front door glazing",(x,-0.92,1.62),(0.035,0.72,0.46),GLASS,0.02,root)
        cube("Rear door glazing",(x,-0.14,1.62),(0.035,0.56,0.46),GLASS,0.02,root)
        cube("Door lower moulding",(side*0.985,-0.63,1.02),(0.035,0.95,0.07),NAVY,0.01,root)
        cube("Door handle",(side*1.01,-0.45,1.25),(0.025,0.18,0.045),ALLOY,0.01,root)
        cube("Wing mirror",(side*1.08,-1.2,1.57),(0.18,0.22,0.14),BLACK,0.045,root)
        cube("Side step",(side*1.02,0.05,0.55),(0.16,1.35,0.12),BLACK,0.035,root)
        text_obj("MALAWI POLICE",(side*1.006,-0.63,1.12),0.14, NAVY,root,side)
        text_obj("990",(side*1.008,-0.02,1.12),0.2,NAVY,root,side)
        # blue-and-white reflective side stripe
        cube("Reflective side livery",(side*0.994,-0.67,0.91),(0.025,1.3,0.12),BLUE,0.012,root)
    # front fascia, lamps, bullbar and grille
    cube("Front grille surround",(0,-2.37,0.99),(1.0,0.07,0.34),BLACK,0.025,root)
    for z in (0.91,1.02,1.13): cube("Grille horizontal slat",(0,-2.416,z),(0.86,0.025,0.025),ALLOY,0.008,root)
    for side in (-1,1):
        cube("LED headlamp",(side*0.67,-2.38,1.2),(0.42,0.06,0.22),GLASS,0.035,root)
        cube("Front indicator",(side*0.78,-2.39,0.91),(0.16,0.05,0.07),YELLOW,0.015,root)
        cube("Rear tail lamp",(side*0.82,2.25,1.36),(0.14,0.07,0.48),RED,0.025,root)
        curve("Bullbar upright",[(side*0.78,-2.42,0.62),(side*0.78,-2.5,1.35)],0.045,BLACK,root)
    curve("Bullbar upper rail",[(-0.78,-2.5,1.35),(0,-2.5,1.4),(0.78,-2.5,1.35)],0.045,BLACK,root)
    cube("Front bumper",(0,-2.38,0.62),(2.04,0.25,0.22),BLACK,0.06,root)
    # roof lightbar and beacon domes
    cube("Emergency lightbar base",(0,-0.55,2.14),(1.18,0.18,0.08),BLACK,0.035,root)
    for side in (-1,1):
        uv("Blue LED beacon",(side*0.42,-0.55,2.25),(0.2,0.12,0.13),LED,root)
    red_led=mat("Police emergency red LED",(0.82,0.018,0.012),0.05,0.18,emission=(1.0,0.012,0.004))
    cube("Emergency lightbar clear lens",(0,-0.55,2.22),(1.42,0.2,0.11),GLASS,0.035,root)
    for side in (-1,1):
        uv("Red emergency beacon",(side*0.22,-0.55,2.25),(0.13,0.11,0.105),red_led,root)
    curve("Roof radio aerial",[(0.72,0.25,2.08),(0.78,0.28,2.52)],0.018,BLACK,root)
    cube("Roof rack front rail",(0,0.32,2.12),(1.28,0.055,0.06),ALLOY,0.02,root)
    cube("Roof rack rear rail",(0,0.94,2.12),(1.28,0.055,0.06),ALLOY,0.02,root)
    # Sculpted bonnet creases, tow points, mud flaps and rear recovery hardware.
    for side in (-1,1):
        curve("Bonnet character crease",[(side*0.22,-2.18,1.32),(side*0.34,-1.72,1.34),(side*0.48,-1.28,1.31)],0.018,ALLOY,root)
        cube("Front recovery point",(side*0.62,-2.48,0.58),(0.18,0.12,0.12),YELLOW,0.025,root)
        cube("Rear mud flap",(side*0.82,2.18,0.42),(0.34,0.08,0.46),BLACK,0.025,root)
        cube("Rear parking sensor",(side*0.55,2.31,0.66),(0.07,0.025,0.07),ALLOY,0.02,root)
    cube("Rear step bumper",(0,2.36,0.62),(2.08,0.28,0.2),BLACK,0.055,root)
    cube("Rear tow hitch",(0,2.53,0.43),(0.18,0.28,0.12),ALLOY,0.025,root)
    # wheel arches and 4x4 running gear
    for y in (-1.45,1.48):
        for side in (-1,1):
            wheel(root,side*0.99,y,0.62,0.46,0.24)
            curve("Wheel arch trim",[(side*0.98,y-0.54,0.62),(side*1.02,y-0.4,1.12),(side*1.02,y+0.4,1.12),(side*0.98,y+0.54,0.62)],0.045,BLACK,root)
    # interior glimpses through glazing
    cube("Dashboard",(0,-1.15,1.34),(1.52,0.28,0.12),BLACK,0.035,root)
    for side in (-1,1):
        cube("Front seat cushion",(side*0.42,-0.48,1.24),(0.42,0.48,0.13),SEAT,0.05,root)
        cube("Front seat back",(side*0.42,-0.12,1.52),(0.42,0.13,0.52),SEAT,0.05,root)
    return root


def rigged_wheel(parent, name, x, y, z, radius=0.42, width=0.24):
    group=bpy.data.objects.new(name,None)
    bpy.context.collection.objects.link(group)
    group.parent=parent
    group.location=(x,y,z)
    tyre=cyl("Tyre | radial rubber",(0,0,0),radius,width,RUBBER,"X",group,40)
    for side in (-1,1):
        face_x=side*(width*0.5+0.012)
        cyl("Alloy rim | machined face",(face_x,0,0),radius*0.66,0.025,ALLOY,"X",group,32)
        cyl("Wheel hub | centre cap",(face_x+side*0.018,0,0),radius*0.22,0.035,BLACK,"X",group,20)
        for bolt in range(8):
            a=math.tau*bolt/8
            cyl("Wheel lug",(face_x+side*0.035,math.cos(a)*radius*0.43,math.sin(a)*radius*0.43),radius*0.035,0.018,ALLOY,"X",group,8)
    # Tread ribs are a single low-cost mesh, not dozens of independent objects.
    verts=[]; faces=[]
    for n in range(32):
        a=math.tau*n/32
        ca=math.cos(a); sa=math.sin(a)
        for band in (-1,0,1):
            cx=band*width*0.28
            cy=ca*(radius+0.006); cz=sa*(radius+0.006)
            hx=width*0.105; hy=0.028; hz=0.018
            base=len(verts)
            for dx,dy,dz in [(-hx,-hy,-hz),(hx,-hy,-hz),(hx,hy,-hz),(-hx,hy,-hz),(-hx,-hy,hz),(hx,-hy,hz),(hx,hy,hz),(-hx,hy,hz)]:
                verts.append((cx+dx,cy+dy*ca-dz*sa,cz+dy*sa+dz*ca))
            faces.extend([(base+0,base+3,base+2,base+1),(base+4,base+5,base+6,base+7),(base+0,base+1,base+5,base+4),(base+1,base+2,base+6,base+5),(base+2,base+3,base+7,base+6),(base+3,base+0,base+4,base+7)])
    tread=bpy.data.meshes.new("Radial tread | mesh")
    tread.from_pydata(verts,[],faces); tread.materials.append(RUBBER); tread.update()
    tread_obj=bpy.data.objects.new("Tyre tread | moulded blocks",tread)
    bpy.context.collection.objects.link(tread_obj); tread_obj.parent=group
    return group

def make_civilian_vehicle(kind):
    # Coordinates: front faces -Y; X is width and Z is height, matching game vehicle rigs.
    specs={
      "car_sedan": (1.86,4.62,1.62,0.43,4,"sedan"),
      "car_suv": (1.98,4.92,1.92,0.48,4,"suv"),
      "car_bus": (2.42,8.45,3.18,0.52,6,"bus"),
      "car_truck": (2.48,6.65,2.92,0.54,6,"truck"),
    }
    width,length,height,wheel_r,axles,style=specs[kind]
    root=bpy.data.objects.new(kind+" | detailed Malawi road vehicle",None)
    bpy.context.collection.objects.link(root)
    paint_palette={
      "car_sedan": (0.10,0.20,0.32),
      "car_suv": (0.78,0.76,0.68),
      "car_bus": (0.82,0.78,0.68),
      "car_truck": (0.78,0.79,0.76),
    }
    paint=mat(kind+" | automotive metallic paint",paint_palette[kind],0.42,0.24)
    trim=BLACK; glass=GLASS; chrome=ALLOY
    if style in ("bus","truck"):
        cube("Ladder frame",(0,0,0.58),(width*0.82,length*0.94,0.22),BLACK,0.045,root)
        cube("Lower chassis body",(0,0,0.92),(width,length*0.88,0.62),paint,0.13,root)
        if style=="bus":
            cube("Passenger cabin shell",(0,0.08,2.05),(width*0.96,length*0.78,2.05),paint,0.13,root)
            cube("Roof cap",(0,0.08,3.12),(width*0.92,length*0.76,0.16),trim,0.035,root)
            for side in (-1,1):
                for n in range(8):
                    yy=-length*0.31+n*(length*0.62/7)
                    cube("Panoramic passenger window",(side*(width*0.49),yy,2.32),(0.035,0.76,0.94),glass,0.025,root)
                cube("Passenger entry door",(side*(width*0.492),-length*0.24,1.72),(0.045,0.9,1.72),trim,0.035,root)
                cube("Bus destination display",(side*(width*0.5),-length*0.39,2.88),(0.035,1.15,0.24),NAVY,0.02,root)
            cube("Front panoramic windscreen",(0,-length*0.405,2.28),(width*0.78,0.04,1.0),glass,0.035,root)
            cube("Rear window",(0,length*0.405,2.32),(width*0.72,0.04,0.86),glass,0.035,root)
        else:
            cube("Truck cab",(0,-length*0.29,1.72),(width*0.96,length*0.38,1.88),paint,0.14,root)
            cube("Cab roof",(0,-length*0.29,2.72),(width*0.84,length*0.36,0.16),trim,0.045,root)
            cube("Windscreen",(0,-length*0.485,2.08),(width*0.76,0.04,0.82),glass,0.035,root)
            cube("Rear cab window",(0,-length*0.09,2.12),(width*0.64,0.04,0.54),glass,0.025,root)
            for side in (-1,1):
                cube("Cab side glazing",(side*width*0.49,-length*0.29,2.12),(0.035,0.9,0.7),glass,0.025,root)
            cube("Cargo box",(0,length*0.19,1.92),(width*0.98,length*0.48,1.72),LIMESTONE,0.12,root)
            cube("Cargo roof rail",(0,length*0.19,2.82),(width*0.99,length*0.49,0.09),ALLOY,0.025,root)
            for side in (-1,1):
                for n in range(5):
                    yy=length*0.02+n*length*0.085
                    cube("Cargo side rib",(side*width*0.5,yy,1.95),(0.045,0.055,1.45),chrome,0.012,root)
    else:
        cube("Monocoque chassis",(0,0,0.58),(width*0.86,length*0.92,0.22),trim,0.055,root)
        cube("Lower body shell",(0,0,0.94),(width,length*0.9,0.62),paint,0.15,root)
        cube("Sculpted bonnet",(0,-length*0.32,1.15),(width*0.97,length*0.29,0.38),paint,0.11,root)
        cabin_len=length*0.46 if style=="sedan" else length*0.49
        cabin_y=-length*0.015
        cube("Cabin greenhouse",(0,cabin_y,1.52),(width*0.83,cabin_len,0.82),paint,0.12,root)
        cube("Roof panel",(0,cabin_y,1.96),(width*0.8,cabin_len*0.9,0.14),paint,0.06,root)
        cube("Front windscreen",(0,-length*0.205,1.57),(width*0.74,0.045,0.57),glass,0.025,root).rotation_euler[0]=-0.24
        cube("Rear windscreen",(0,length*0.205,1.56),(width*0.72,0.045,0.52),glass,0.025,root).rotation_euler[0]=0.22
        for side in (-1,1):
            for yy in (-length*0.105,length*0.075):
                cube("Side door glass",(side*width*0.418,yy,1.61),(0.035,length*0.16,0.46),glass,0.02,root)
            cube("Mirror housing",(side*width*0.54,-length*0.19,1.58),(0.18,0.22,0.14),trim,0.04,root)
            cube("Door handle",(side*width*0.51,length*0.015,1.25),(0.025,0.17,0.045),chrome,0.012,root)
            cube("Lower door sill",(side*width*0.505,0.03,0.78),(0.06,length*0.42,0.1),trim,0.025,root)
            curve("Door shut line",[(side*width*0.505,-length*0.2,1.16),(side*width*0.505,-length*0.2,0.88),(side*width*0.505,length*0.19,0.88),(side*width*0.505,length*0.19,1.16)],0.009,BLACK,root)
        for side in (-1,1):
            for yy in (-length*0.32,length*0.32):
                curve("Wheel arch lip",[(side*width*0.48,yy-wheel_r*1.2,0.62),(side*width*0.5,yy-wheel_r*0.85,1.12),(side*width*0.5,yy+wheel_r*0.85,1.12),(side*width*0.48,yy+wheel_r*1.2,0.62)],0.035,trim,root)
        cube("Dashboard",(0,-length*0.13,1.37),(width*0.78,0.24,0.13),trim,0.025,root)
        cube("Front seats",(0,-length*0.035,1.28),(width*0.58,0.42,0.42),SEAT,0.07,root)
    # Common front/rear details, glazing, reflectors and service hardware.
    front=-length*0.5
    rear=length*0.5
    cube("Front grille surround",(0,front-0.035,1.0),(width*0.42,0.075,0.28),trim,0.025,root)
    for z in (0.91,1.0,1.09):
        cube("Grille horizontal chrome slat",(0,front-0.078,z),(width*0.34,0.022,0.018),chrome,0.006,root)
    for side in (-1,1):
        cube("LED headlamp",(side*width*0.35,front-0.04,1.22),(width*0.19,0.055,0.18),glass,0.025,root)
        cube("Amber indicator",(side*width*0.43,front-0.045,1.0),(0.13,0.05,0.065),YELLOW,0.012,root)
        cube("Rear combination lamp",(side*width*0.4,rear+0.035,1.16),(0.15,0.06,0.42),RED,0.025,root)
    cube("Front bumper",(0,front-0.1,0.64),(width*1.02,0.22,0.2),trim,0.045,root)
    cube("Rear bumper",(0,rear+0.1,0.64),(width*1.02,0.22,0.2),trim,0.045,root)
    cube("Registration plate",(0,front-0.145,0.83),(0.42,0.025,0.14),WHITE,0.012,root)
    if style=="bus":
        cube("Fleet livery band",(0,0,1.2),(width*1.005,length*0.76,0.12),NAVY,0.012,root)
    if style=="truck":
        for side in (-1,1):
            cube("Side underrun guard",(side*width*0.5,0.05,0.48),(0.07,length*0.48,0.12),YELLOW,0.018,root)
    wheel_positions=[-length*0.32,length*0.32] if axles==4 else [-length*0.34,length*0.05,length*0.34]
    for axle,yy in enumerate(wheel_positions):
        for side in (-1,1):
            rigged_wheel(root,["wheel-fl","wheel-fr","wheel-rl","wheel-rr","wheel-ml","wheel-mr"][axle*2+(0 if side<0 else 1)],side*(width*0.51),yy,wheel_r,wheel_r,0.25 if style in ("sedan","suv") else 0.3)
    # Mirrors, mud flaps, side repeaters and exhaust outlets complete the road-going silhouette.
    for side in (-1,1):
        cube("Side repeater",(side*width*0.505,-length*0.19,1.0),(0.035,0.12,0.055),YELLOW,0.012,root)
        cube("Mud flap",(side*width*0.48,rear-0.12,0.43),(0.22,0.08,0.38),trim,0.02,root)
    return root

def make_civilian_sedan(): return make_civilian_vehicle("car_sedan")
def make_civilian_suv(): return make_civilian_vehicle("car_suv")
def make_civilian_bus(): return make_civilian_vehicle("car_bus")
def make_civilian_truck(): return make_civilian_vehicle("car_truck")

def make_directorate():
    root=bpy.data.objects.new("Directorate 040 | traffic patrol SUV",None); bpy.context.collection.objects.link(root)
    cube("4x4 monocoque chassis",(0,0,0.56),(1.72,4.1,0.22),BLACK,0.07,root)
    cube("Lower body",(0,0.05,0.96),(1.92,4.05,0.62),WHITE,0.16,root)
    cube("Engine bonnet",(0,-1.47,1.16),(1.86,1.05,0.34),WHITE,0.13,root)
    cube("Cabin roof",(0,0.1,2.02),(1.78,2.25,0.16),WHITE,0.1,root)
    cube("Windscreen",(0,-0.98,1.58),(1.58,0.035,0.65),GLASS,0.025,root)
    cube("Rear windscreen",(0,1.16,1.58),(1.58,0.035,0.58),GLASS,0.025,root)
    for side in (-1,1):
        x=side*0.974
        for y in (-0.45,0.38):
            cube("Side window",(x,y,1.64),(0.035,0.72,0.48),GLASS,0.02,root)
        cube("Mirror housing",(side*1.08,-0.83,1.58),(0.17,0.22,0.14),BLACK,0.04,root)
        cube("Door handle",(side*1.0,0.12,1.22),(0.025,0.16,0.04),ALLOY,0.01,root)
        # Alternating blue/yellow traffic directorate battenburg panels
        for j in range(7):
            y=-1.35+j*0.43
            cube("Battenburg blue tile",(side*0.99,y,0.99),(0.035,0.22,0.24),BLUE,0.008,root)
            cube("Battenburg amber tile",(side*0.995,y+0.22,0.99),(0.035,0.22,0.24),YELLOW,0.008,root)
        text_obj("ROAD TRAFFIC",(side*1.012,-0.55,1.32),0.115,NAVY,root,side)
        text_obj("DIRECTORATE 040",(side*1.014,0.45,1.32),0.105,NAVY,root,side)
        cube("Running board",(side*1.02,0.1,0.55),(0.14,1.15,0.11),BLACK,0.03,root)
    cube("Front grille",(0,-2.11,1.02),(0.95,0.06,0.32),BLACK,0.025,root)
    for j in range(5): cube("Grille bars",(0,-2.15,0.9+j*0.055),(0.8,0.025,0.018),ALLOY,0.006,root)
    for side in (-1,1):
        cube("LED headlamp",(side*0.68,-2.11,1.2),(0.36,0.06,0.18),GLASS,0.025,root)
        cube("Tail lamp",(side*0.82,2.1,1.26),(0.12,0.07,0.4),RED,0.02,root)
        wheel(root,side*0.99,-1.36,0.59,0.43,0.23)
        wheel(root,side*0.99,1.35,0.59,0.43,0.23)
    cube("Front bumper",(0,-2.12,0.62),(2.02,0.24,0.2),BLACK,0.055,root)
    cube("ANPR gantry",(0,-0.05,2.17),(1.08,0.2,0.12),BLACK,0.025,root)
    for side in (-1,1):
        cube("ANPR camera",(side*0.36,-0.05,2.28),(0.22,0.16,0.13),DARK,0.025,root)
        uv("Emergency blue LED",(side*0.5,0.1,2.14),(0.13,0.1,0.1),LED,root)
    cube("Rear spoiler",(0,1.9,1.62),(1.65,0.14,0.08),NAVY,0.025,root)
    return root

def airfoil_blade(name, length, root_chord, tip_chord, thickness, material, parent):
    # Lightweight two-station airfoil mesh, with a swept tip and rounded leading edge.
    verts=[]; faces=[]
    stations=[(0.22,root_chord,0.0),(length,tip_chord,0.16)]
    profile=[(-0.50,0.0),(-0.25,0.46),(0.0,0.62),(0.25,0.46),(0.50,0.0),(0.25,-0.28),(0.0,-0.36),(-0.25,-0.28)]
    ring=len(profile)
    for radial,chord,sweep in stations:
        for cx,cz in profile:
            verts.append((sweep+cx*chord,radial,cz*thickness))
    for i in range(ring):
        j=(i+1)%ring
        faces.append((i,j,ring+j,ring+i))
    faces.append(tuple(range(ring)))
    faces.append(tuple(range(ring,ring*2)))
    mesh=bpy.data.meshes.new(name+" airfoil")
    mesh.from_pydata(verts,[],faces); mesh.materials.append(material); mesh.update()
    obj=bpy.data.objects.new(name,mesh); bpy.context.collection.objects.link(obj)
    obj.parent=parent
    for poly in mesh.polygons: poly.use_smooth=True
    return obj

def make_gazelle():
    root=bpy.data.objects.new("SA 341 Gazelle | Malawi Police helicopter",None); bpy.context.collection.objects.link(root)
    # Main fuselage, aerodynamic nose and tapering tail boom
    uv("Monocoque fuselage",(0,0.0,1.55),(0.86,2.45,0.92),HELIWHITE,root,40,24)
    uv("Forward cockpit nose",(0,-1.75,1.55),(0.78,1.12,0.7),HELIWHITE,root,32,20)
    uv("Tail transition",(0,2.05,1.62),(0.5,0.8,0.55),HELIWHITE,root)
    # Deep dark glazed cockpit panels and side doors
    uv("Curved wraparound cockpit glass",(0,-1.93,1.84),(0.71,0.72,0.48),HELIBLACK,root,32,20)
    for side in (-1,1):
        cube("Sliding cabin door",(side*0.82,0.12,1.53),(0.035,1.12,0.82),HELIBLUE,0.035,root)
        cube("Cabin side glazing",(side*0.85,-0.02,1.91),(0.035,0.76,0.34),HELIBLACK,0.025,root)
        cube("Cabin rear window",(side*0.72,0.93,1.87),(0.035,0.42,0.31),HELIBLACK,0.02,root)
        cube("Door handle",(side*0.88,0.38,1.42),(0.035,0.2,0.045),ALLOY,0.01,root)
        cube("Police blue side stripe",(side*0.81,0.0,1.08),(0.035,1.8,0.16),HELIBLUE,0.015,root)
    # Tail boom, vertical fin and horizontal stabiliser
    curve("Tapered tail boom",[(0,1.95,1.7),(0,3.1,1.75),(0,4.6,1.86),(0,5.45,2.0)],0.18,HELIWHITE,root)
    cube("Vertical tail fin",(0,5.15,2.35),(0.13,0.5,0.9),HELIWHITE,0.035,root)
    cube("Tailplane",(0,4.65,1.92),(2.0,0.38,0.09),HELIWHITE,0.025,root)
    # Landing skids on cross-tubes
    # Antenna, pitot probes, landing/search lights and rotor warning stripes.
    for side in (-1,1):
        curve("Fuselage aerial",[(side*0.38,0.65,2.34),(side*0.42,0.88,2.78)],0.018,DARK,root)
        curve("Forward pitot probe",[(side*0.48,-2.15,1.68),(side*0.72,-2.42,1.68)],0.014,ALLOY,root)
    searchlight=mat("Helicopter searchlight lens",(0.9,0.82,0.58),0.1,0.16,emission=(1.0,0.78,0.42))
    uv("Nose searchlight",(0,-2.42,1.26),(0.17,0.12,0.13),searchlight,root,20,12)
    cube("Tail warning stripe",(0,4.95,2.32),(0.18,0.28,0.58),HELIBLUE,0.025,root)
    for side in (-1,1):
        curve("Landing skid",[(side*0.82,-1.35,0.54),(side*0.82,-0.9,0.42),(side*0.82,1.5,0.42),(side*0.82,1.9,0.54)],0.055,DARK,root)
        curve("Skid support",[(side*0.55,-0.72,0.88),(side*0.82,-0.55,0.45)],0.045,DARK,root)
        curve("Skid support",[(side*0.55,0.95,0.88),(side*0.82,1.12,0.45)],0.045,DARK,root)
    # Cross-tubes, skid wear shoes and vibration isolators for the landing gear.
    curve("Forward skid cross tube",[(-0.82,-0.62,0.47),(0,-0.62,0.47),(0.82,-0.62,0.47)],0.045,ALLOY,root)
    curve("Aft skid cross tube",[(-0.82,0.92,0.47),(0,0.92,0.47),(0.82,0.92,0.47)],0.045,ALLOY,root)
    for side in (-1,1):
        for y in (-1.22,1.55):
            cube("Skid abrasion shoe",(side*0.82,y,0.39),(0.16,0.46,0.07),ALLOY,0.025,root)
        curve("Cabin door upper rail",[(side*0.86,-0.48,2.12),(side*0.86,0.82,2.12)],0.025,ALLOY,root)
        curve("Cabin door lower rail",[(side*0.86,-0.48,1.12),(side*0.86,0.82,1.12)],0.025,ALLOY,root)
    # Windscreen framing, twin wiper arms and compact service panels.
    for side in (-1,1):
        curve("Cockpit windscreen frame",[(side*0.48,-2.25,1.65),(side*0.62,-2.2,2.02),(side*0.38,-1.78,2.23)],0.022,ALLOY,root)
        curve("Windscreen wiper arm",[(side*0.08,-2.49,1.42),(side*0.34,-2.48,1.46),(side*0.55,-2.39,1.55)],0.018,DARK,root)
        cube("Engine access panel",(side*0.72,0.72,1.26),(0.025,0.46,0.26),HELIWHITE,0.02,root)
    # Red/green position lamps and a white tail strobe are carried by the airframe.
    nav_red=mat("Aircraft | port navigation lamp",(0.85,0.015,0.012),0.05,0.16,emission=(1.0,0.01,0.005))
    nav_green=mat("Aircraft | starboard navigation lamp",(0.015,0.72,0.16),0.05,0.16,emission=(0.01,0.9,0.08))
    strobe=mat("Aircraft | tail strobe",(0.92,0.94,1.0),0.05,0.16,emission=(1.0,1.0,1.0))
    uv("Port navigation lamp",(-0.9,0.25,1.86),(0.07,0.11,0.07),nav_red,root,16,10)
    uv("Starboard navigation lamp",(0.9,0.25,1.86),(0.07,0.11,0.07),nav_green,root,16,10)
    uv("Tail anti-collision strobe",(0,5.25,2.75),(0.07,0.08,0.07),strobe,root,16,10)
    # Main rotor hub and independently animated blade group
    main=bpy.data.objects.new("rotor-main",None); bpy.context.collection.objects.link(main); main.parent=root; main.location=(0,0.05,2.48)
    cyl("Main rotor mast",(0,0,0.24),0.095,0.48,DARK,"Z",main)
    cyl("Main rotor hub",(0,0,0.5),0.22,0.14,ALLOY,"Z",main)
    # Three swept, tapered composite blades match the Gazelle's distinctive rotor head.
    for index in range(3):
        angle=index*math.pi*2/3
        blade=airfoil_blade("Main rotor blade",2.72,0.31,0.13,0.075,DARK,main)
        blade.location.z=0.65
        blade.rotation_euler[2]=angle
        uv("Rotor blade tip",(0,2.67,0.65),(0.075,0.12,0.035),YELLOW,main,16,8)
        grip=cube("Main rotor blade grip",(0,0.34,0.66),(0.34,0.26,0.12),ALLOY,0.035,main)
        grip.rotation_euler[2]=angle
    # Fenestron-style enclosed tail fan, with eleven narrow blades and a protective duct.
    tail=bpy.data.objects.new("rotor-tail",None)
    bpy.context.collection.objects.link(tail); tail.parent=root; tail.location=(0.0,5.3,2.12)
    cyl("Fenestron rotor hub",(0,0,0),0.12,0.28,ALLOY,"X",tail)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.78,minor_radius=0.065,major_segments=40,minor_segments=10,location=(0,0,0))
    duct=bpy.context.object; duct.name="Fenestron protective duct"; duct.rotation_euler[1]=math.pi/2; finish(duct,HELIBLUE,0.012); duct.parent=tail
    for index in range(11):
        angle=index*math.pi*2/11
        blade=airfoil_blade("Tail rotor blade",0.69,0.15,0.075,0.045,DARK,tail)
        blade.rotation_euler[0]=angle
    for angle in (0,math.pi*2/3,math.pi*4/3):
        vane=cube("Fenestron stator vane",(0,0,0.52),(0.07,0.42,0.08),ALLOY,0.012,tail)
        vane.rotation_euler[0]=angle
    # Interior visible through cabin glass
    cube("Flight deck instrument panel",(0,-1.28,1.55),(1.18,0.16,0.3),BLACK,0.04,root)
    for x in (-0.38,-0.12,0.12,0.38):
        cube("Avionics screen",(x,-1.37,1.65),(0.16,0.025,0.12),SCREEN,0.018,root)
    for side in (-1,1):
        cube("Pilot seat base",(side*0.28,-0.72,1.12),(0.38,0.42,0.14),SEAT,0.05,root)
        cube("Pilot seat back",(side*0.28,-0.45,1.42),(0.38,0.14,0.56),SEAT,0.05,root)
        curve("Control cyclic",(side*0.28,-1.0,1.13),(side*0.28,-1.0,1.13),0.02,BLACK,root) if False else None
    return root

def add_window_grid(parent, width, depth, floors, floor_height, material):
    for level in range(floors):
        z=1.1+level*floor_height
        for xidx in range(5):
            x=(xidx-2)*(width/5.6)
            cube("Curtain wall window",(x,-depth/2-0.012,z),(width/7.0,0.035,floor_height*0.72),material,0.008,parent)
            cube("Curtain wall rear window",(x,depth/2+0.012,z),(width/7.0,0.035,floor_height*0.72),material,0.008,parent)

def make_landmarks():
    root=bpy.data.objects.new("Lilongwe civic landmarks | architectural hero set",None); bpy.context.collection.objects.link(root)
    tower=bpy.data.objects.new("civic_tower",None); bpy.context.collection.objects.link(tower); tower.parent=root
    cube("Civic tower podium",(0,0,1.0),(24,18,2),LIMESTONE,0.18,tower)
    cube("Civic tower lower block",(0,0,7.5),(18,14,11),CONCRETE,0.18,tower)
    for side in (-1,1):
        cube("Tower vertical bronze fin",(side*8.8,0,7.8),(0.28,14.2,12),ARCHMETAL,0.04,tower)
    for z in (3.2,5.5,7.8,10.1,12.4):
        cube("Tower floor band",(0,0,z),(18.4,14.3,0.18),LIMESTONE,0.025,tower)
    # Side elevations receive their own recessed glazing rhythm and structural fins.
    for side in (-1,1):
        for floor in range(5):
            for col in range(4):
                cube("Civic tower side glazing",(side*9.015,-4.8+col*3.2,3.35+floor*2.05),(0.035,2.35,1.25),ARCHGLASS,0.018,tower)
                cube("Civic tower side mullion",(side*9.045,-4.8+col*3.2,3.35+floor*2.05),(0.045,0.045,1.34),ARCHMETAL,0.008,tower)
        for y in (-6.2,-3.1,0,3.1,6.2):
            cube("Civic tower vertical facade fin",(side*9.12,y,7.5),(0.16,0.12,10.7),ARCHMETAL,0.025,tower)
    towerBody=bpy.data.objects.new("Civic tower upper shaft",None); bpy.context.collection.objects.link(towerBody); towerBody.parent=tower
    towerBody.location=(0,0,14)
    cube("Upper shaft core",(0,0,5),(13,11,10),ARCHGLASS,0.12,towerBody)
    for side in (-1,1):
        cube("Upper shaft vertical mullion",(side*6.4,0,5),(0.16,11.2,10),ARCHMETAL,0.02,towerBody)
    for z in range(11):
        cube("Upper shaft transom",(0,0,z*0.9+0.6),(13.1,11.25,0.07),ARCHMETAL,0.01,towerBody)
    cube("Civic tower crown",(0,0,10.4),(14,12,0.8),LIMESTONE,0.1,towerBody)
    cube("Rooftop plant enclosure",(0,0,11.2),(7,5,1.1),ROOF,0.12,towerBody)
    cube("Civic tower mast",(0,0,12.4),(0.18,0.18,1.6),ARCHMETAL,0.03,towerBody)
    # Distinct annexes retained as separately placeable named landmark children
    ministry=bpy.data.objects.new("ministry_complex",None); bpy.context.collection.objects.link(ministry); ministry.parent=root; ministry.location=(0,0,0)
    cube("Ministry main wing",(0,0,3.2),(28,16,6.4),LIMESTONE,0.16,ministry)
    cube("Ministry glass entrance",(0,-8.1,2.6),(8,0.25,4.8),ARCHGLASS,0.04,ministry)
    cube("Ministry entrance canopy",(0,-9.1,5.05),(11,2.2,0.28),ARCHMETAL,0.08,ministry)
    for x in (-4.4,-2.2,0,2.2,4.4):
        cube("Ministry entrance mullion",(x,-8.28,2.6),(0.08,0.08,4.55),ALLOY,0.012,ministry)
    for side in (-1,1):
        for floor in range(2):
            for col in range(5):
                cube("Ministry wing window",(side*17,-5.3+col*2.6,1.7+floor*2.0),(0.045,1.35,0.92),ARCHGLASS,0.018,ministry)
    for side in (-1,1):
        cube("Ministry wing",(side*17,0,2.4),(8,13,4.8),CONCRETE,0.14,ministry)
    hangar=bpy.data.objects.new("chisamba_hangar",None); bpy.context.collection.objects.link(hangar); hangar.parent=root
    cube("Hangar apron",(0,0,0.12),(40,32,0.24),ROOF,0.05,hangar)
    cube("Hangar shell",(0,0,6),(30,20,12),LIMESTONE,0.16,hangar)
    cube("Hangar roof",(0,0,12.2),(31,21,0.5),ROOF,0.12,hangar)
    cube("Hangar sliding doors",(0,-10.15,5.4),(18,0.18,10.4),ARCHMETAL,0.05,hangar)
    for x in range(-8,9,2):
        cube("Hangar door rib",(x,-10.27,5.4),(0.08,0.06,10.1),ALLOY,0.01,hangar)
    terminal=bpy.data.objects.new("waterfront_terminal",None); bpy.context.collection.objects.link(terminal); terminal.parent=root
    cube("Terminal podium",(0,0,0.65),(32,20,1.3),CONCRETE,0.12,terminal)
    cube("Terminal glass hall",(0,0,4.5),(28,16,7.4),ARCHGLASS,0.12,terminal)
    cube("Terminal roof canopy",(0,0,8.5),(32,19,0.6),ROOF,0.12,terminal)
    for x in range(-12,13,3):
        cube("Terminal vertical mullion",(x,-8.1,4.5),(0.12,0.1,7),ARCHMETAL,0.012,terminal)
    return root

def export_asset(name, builder):
    clear_scene()
    root=builder()
    bpy.ops.object.select_all(action="DESELECT")
    bpy.ops.object.select_all(action='SELECT')
    bpy.context.view_layer.objects.active=root
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,name+".glb"), export_format="GLB", use_selection=True, export_apply=True)
    print("Exported Blender hero asset:",name)

export_asset("police_990",make_pickup)
export_asset("car_sedan",make_civilian_sedan)
export_asset("car_suv",make_civilian_suv)
export_asset("car_bus",make_civilian_bus)
export_asset("car_truck",make_civilian_truck)
export_asset("directorate_040",make_directorate)
export_asset("heli_light",make_gazelle)
export_asset("lilongwe_landmarks",make_landmarks)
