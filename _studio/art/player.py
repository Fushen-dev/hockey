"""CHEL 27 skater. Run from Blender in background with --factory-startup.
Model in right-handed metres, Y up, +Z down ice. B maps to Blender space.
"""
import bpy, json, math
from math import pi, sin, cos, sqrt
from mathutils import Vector as V, Matrix as M, Quaternion as Q
from pathlib import Path
root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.render.fps = 30
scene.unit_settings.system = 'METRIC'
B = M.Rotation(pi/2,4,'X')
def T(v): return M.Translation(V(v))
def R(axis,angle): return M.Rotation(angle,4,axis)
def tf(p,r): return T(p) @ r
def clamp(v): return max(0,min(1,v))
def shift(p,x=0,y=0,z=0): return V(p)+V((x,y,z))
def side(s): return '.L' if s==1 else '.R'
bones={}
def bone(name,a,b,parent=None):
    bones[name]=(V(a),V(b),parent)
bone('root',(0,0,0),(0,.16,0))
bone('hips',(0,1.03,0),(0,1.18,0),'root')
bone('spine',(0,1.18,0),(0,1.37,0),'hips')
bone('chest',(0,1.37,0),(0,1.615,0),'spine')
bone('neck',(0,1.615,0),(0,1.716,0),'chest')
bone('head',(0,1.716,0),(0,1.935,0),'neck')
bone('jaw',(0,1.753,-.024),(0,1.687,.084),'head')
for s in (-1,1):
    k=side(s); x=s*.10
    bone('thigh'+k,(x,1.03,0),(x,.585,0),'hips')
    bone('shin'+k,(x,.585,0),(x,.14,0),'thigh'+k)
    bone('skate'+k,(x,.14,0),(x,.14,.189),'shin'+k)
    bone('collar'+k,(s*.065,1.578,0),(s*.231,1.565,0),'chest')
    bone('upper'+k,(s*.231,1.565,0),(s*.231,1.243,0),'collar'+k)
    bone('fore'+k,(s*.231,1.243,0),(s*.231,.898,0),'upper'+k)
    bone('glove'+k,(s*.231,.898,0),(s*.231,.80,0),'fore'+k)
    for i in range(4):
        x=s*.231+(i-1.5)*.031
        bone('finger%d'%i+k,(x,.91,.047),(x,.855,.029),'glove'+k)
    bone('thumb'+k,(s*.175,.94,0),(s*.17,.88,.04),'glove'+k)
blade=V((.375,.036,.55))
shaft=V((-.43,sqrt(1-.43**2),0))
bone('stick',blade,blade+shaft*1.50,'root')
arm=bpy.data.armatures.new('Skater skeleton')
rig=bpy.data.objects.new('Skater',arm)
bpy.context.collection.objects.link(rig)
bpy.context.view_layer.objects.active=rig
rig.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
for n,(a,b,parent) in bones.items():
    e=arm.edit_bones.new(n)
    e.head=B@a; e.tail=B@b
    if parent: e.parent=arm.edit_bones[parent]
bpy.ops.object.mode_set(mode='OBJECT')
arm.display_type='STICK'
rig.show_in_front=False

# Build a single indexed, weighted mesh. Materials are recoloured per uniform.
palette=dict(jersey='073780',trim='f3f6fd',accent='c1d4ea',pants='071831',seam='121721',
             rubber='232933',laces='dde5ee',steel='768292',helmet='123996',visor='81cbe4',
             glove='093275',boot='10141c',hair='392720',skin='cd9270',lip='995448',
             shadow='673829',iris='365366',eye='e5d8c8',pupil='171312',shaft='182538',blade='171b23',
             tape='ededed',crest='eaeef8',number='f6f8ff',digits='f6f8ff',flow='382515',long='382515',
             curls='382515',beard='422b21',chin='422b21',full='422b21',brow='311e18')
mats={}
for name,col in palette.items():
    m=bpy.data.materials.new(name)
    rgb=tuple((int(col[i:i+2],16)/255)**2.2 for i in (0,2,4))
    m.diffuse_color=(*rgb, .21 if name=='visor' else 1)
    m.roughness=.24 if name in ('helmet','steel','visor','shaft','eye') else .69
    m.metallic=.55 if name=='steel' else .04
    # Preview the first uniform in Blender. The browser uses the same UVs
    # with each club's live colours, insignia, name and number.
    m.use_nodes=True
    bsdf=m.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value=(*rgb,1)
    bsdf.inputs['Metallic'].default_value=m.metallic
    bsdf.inputs['Roughness'].default_value=m.roughness
    if name in ('flow','long','curls','beard','chin','full','visor'):
        bsdf.inputs['Alpha'].default_value=.2 if name=='visor' else 0
        m.diffuse_color=(*rgb,.2 if name=='visor' else 0)
        m.surface_render_method='BLENDED'
    if name in ('number','crest','digits'):
        tex=m.node_tree.nodes.new('ShaderNodeTexImage')
        tex.location=(-480,175)
        tex.image=bpy.data.images.load(str(root/('art/'+name+'.png')))
        tex.image.pack()
        m.node_tree.links.new(tex.outputs['Color'],bsdf.inputs['Base Color'])
        m.node_tree.links.new(tex.outputs['Alpha'],bsdf.inputs['Alpha'])
        m.surface_render_method='BLENDED'
    mats[name]=m
verts=[]; faces=[]; slots=[]; weights=[]; uvs=[]; smooth=[]
def vert(p,w,uv=(0,0)):
    verts.append(B@V(p)); weights.append({w:1} if isinstance(w,str) else w);uvs.append(uv)
    return len(verts)-1
def face(idx,mat,soft=True):
    faces.append(idx);slots.append(mat);smooth.append(soft)
def bridge(a,b,m,closed=True,flip=False,soft=True):
    for j in range(len(a) if closed else len(a)-1):
        k=(j+1)%len(a)
        f=(a[j],a[k],b[k],b[j])
        face(f[::-1] if flip else f,m,soft)
def mix(a,b,t): return {a:1-clamp(t),b:clamp(t)}
# Sections (elevation, halfwidth, depth, forward offset [, lateral offset]).
def loft(rows,mat,w,x=0,z=0,N=20,power=1,detail=None):
    rings=[]
    def pw(t): return math.copysign(abs(t)**power,t)
    for i,row in enumerate(rows):
        y,rx,rz,d,*off=row
        ring=[]
        for j in range(N):
            a=2*pi*j/N
            p=V((x+(off[0] if off else 0)+rx*pw(sin(a)),y,z+d+rz*pw(cos(a))))
            if detail: p=detail(p,a,i)
            ring.append(vert(p,w(V(p)) if callable(w) else w,(j/N,y)))
        if rings: bridge(rings[-1],ring,mat[i-1] if isinstance(mat,list) else mat)
        rings.append(ring)
    for i in (0,-1): face(rings[i][::-1] if i==0 else rings[i],mat[i] if isinstance(mat,list) else mat,False)
    return rings
def oval(c,r,m,w,N=12,H=7,ang=0):
    x,y,z=c; a,b,d=r
    def tilt(p,t,i): return V(c)+R('Z',ang)@(p-V(c))
    loft([(y+b*sin(t),a*cos(t),d*cos(t),0) for t in [-1.53+3.06*i/H for i in range(H+1)]],m,w,x,z,N,detail=tilt if ang else None)
def tube(pts,r,m,w,N=7):
    last=None; e=None
    for i,p in enumerate(pts):
        n=(V(pts[min(len(pts)-1,i+1)])-V(pts[max(0,i-1)])).normalized()
        if e is None: e=n.orthogonal()
        f=n.cross(e).normalized(); e=f.cross(n)
        rad=r[i] if isinstance(r,list) else r
        ring=[vert(V(p)+rad*(e*cos(2*pi*j/N)+f*sin(2*pi*j/N)),w) for j in range(N)]
        if last: bridge(last,ring,m)
        else: face(ring[::-1],m,False)
        last=ring
    face(last,m,False)
def strip(rows,m,w,reverse=False):
    prev=None
    for i,row in enumerate(rows):
        r=[vert(p,w(V(p)) if callable(w) else w,(j/(len(row)-1),i/(len(rows)-1))) for j,p in enumerate(row)]
        if prev: bridge(prev,r,m,False,reverse)
        prev=r

# The shell has angular shoulder pads and a loose hem. Bias wrinkles to the flanks.
def back(p):
    if p.y<1.25: return mix('hips','spine',(p.y-1.03)/.22)
    return mix('spine','chest',(p.y-1.25)/.2)
def cloth(p,a,i):
    w=sin(a)**2
    p.x+=sin(a)*w*(.006*sin(10*a+p.y*14)+.003*sin(17*a-p.y*28))
    p.y+=.007*sin(3*a+.6)*(.3+w) - .027*max(0,-cos(a))**3*clamp((1.16-p.y)*6)
    p.z+=.004*cos(a)*sin(9*a+2*p.y)*w
    return p
torso=[(.966,.232,.161,0),(.98,.234,.163,0),(1.005,.229,.159,0),(1.019,.226,.159,0),
       (1.058,.22,.156,0),(1.072,.22,.154,0),(1.099,.212,.152,0),(1.132,.218,.15,0),
       (1.156,.204,.146,0),(1.193,.203,.148,0),(1.23,.198,.143,0),(1.28,.207,.148,0),
       (1.36,.221,.159,.003),(1.44,.235,.168,.005),(1.5,.253,.16,0),(1.555,.257,.144,-.009),
       (1.602,.241,.122,-.012),(1.632,.167,.106,-.006),(1.647,.091,.085,0)]
loft(torso,['jersey','jersey','accent','trim','accent']+['jersey']*13,back,N=40,power=.88,detail=cloth)
loft([(1.619,.119,.112,.006),(1.636,.113,.109,.005),(1.65,.096,.094,.003),(1.66,.087,.082,.002)],['trim','jersey','seam'],'chest',N=28)
for s in [-1,1]:
    tube([(s*.09,1.644,.043),(s*.069,1.626,.096),(0,1.556,.144)],.006,'trim','chest')
    tube([(s*.115,1.63,.068),(s*.166,1.606,.093),(s*.235,1.57,.08)],.004,'accent','chest')
for i in range(3):
    y=1.578+i*.012
    tube([(-.022-i*.005,y,.145-i*.006),(.022+i*.005,y+.009,.14-i*.006)],.003,'laces','chest')
# Jersey decals follow the surfaces and spine weights.
def profile(y):
    for a,b in zip(torso,torso[1:]):
        if a[0]<=y<=b[0]:
            return [v+(u-v)*(y-a[0])/(b[0]-a[0]) for v,u in zip(a[1:],b[1:])]
def decal(y,j,s,width):
    rx,rz,d=profile(y); a=(j/16-.5)*width/rx
    return (s*rx*math.copysign(abs(sin(a))**.88,a),y,d+s*(rz*(cos(a)**.88)+.006))
for m,s,y0,h,w in [('crest',1,1.20,.302,.288),('number',-1,1.144,.417,.355)]:
    strip([[decal(y0+i*h/20,j,s,w) for j in range(17)] for i in range(21)],m,back)
loft([(.884,.185,.127,0),(.94,.218,.149,0),(1.057,.207,.147,0)],'pants','hips',power=.8)
skate=json.loads((root/'site/assets/skate.js').read_text().split('export default ')[1].split(';')[0])
for s in (-1,1):
    k=side(s); x=s*.10; th='thigh'+k; shin='shin'+k
    def leg(p): return mix(shin,th,(p.y-.542)/.10)
    loft([(.175,.064,.065,0),(.24,.071,.083,0),(.307,.079,.087,.002),(.353,.081,.09,.003),
          (.382,.082,.094,.003),(.401,.083,.094,.003),(.441,.082,.096,.003),(.461,.08,.095,.003),
          (.49,.079,.094,.008),(.535,.084,.098,.013),(.58,.089,.105,.019),(.616,.093,.099,.013),(.669,.088,.084,0)],
         ['jersey']*3+['trim','jersey','trim','jersey','trim']+['jersey']*4,leg,x,N=18,power=.89)
    loft([(.626,.111,.126,.009),(.641,.114,.13,.008),(.72,.112,.137,.001),(.782,.123,.14,0),(.875,.127,.144,0),(.974,.116,.132,0)],['seam']+['pants']*4,th,x,N=20,power=.78)
    for d in [-1,1]:
        tube([(x+s*.115,.64,d*.03),(x+s*.115,.727,d*.03),(x+s*.129,.81,d*.03),(x+s*.13,.916,d*.03)],.004,'trim',th)
    for material,v in skate.items():
        for i in range(0,len(v),9):
            face([vert((x+v[j],v[j+1],v[j+2]),'skate'+k) for j in range(i,i+9,3)],'laces' if material=='trim' else material,False)
    # Padded arms. The forearm fades into the elbow under the sleeve.
    x=s*.231; u='upper'+k; f='fore'+k; g='glove'+k
    def sleeve(p): return mix(f,u,(p.y-1.185)/.113)
    loft([(.942,.061,.062,0),(.995,.069,.072,0),(1.034,.078,.082,0),(1.066,.081,.084,0),
          (1.082,.082,.085,0),(1.132,.085,.088,0),(1.15,.087,.09,0),(1.19,.091,.092,0),
          (1.242,.095,.099,-.004),(1.30,.094,.093,0),(1.4,.094,.097,0),(1.47,.097,.105,0),
          (1.536,.106,.123,0),(1.577,.101,.119,0),(1.61,.074,.091,0),(1.618,.03,.048,0)],
          ['jersey']*3+['accent','trim','accent']+['jersey']*9,sleeve,x,N=20)
    strip([[(x+s*.101*cos(a),1.331+i*.018,-s*.11*sin(a)) for a in [(j-5)*.159 for j in range(11)]] for i in range(8)],'digits',u)
    loft([(.906,.07,.068,0),(.932,.076,.075,0),(.945,.081,.074,0),(.983,.09,.087,0),(1.002,.092,.089,0)],
         ['seam','laces','glove','seam'],f,x,power=.7,N=14)
    oval((x,.896,0),(.077,.074,.064),'seam',g)
    for i in range(4):
        off=(i-1.5)*.031
        loft([(.825,.009,.023,.004),(.847,.015,.042,.005),(.884,.015,.053,.015),(.919,.014,.048,.018)],'glove','finger%d'%i+k,x+off,N=10,power=.64)
    for i in range(3):
        oval((x,.862+i*.033,-.052),(.077,.019,.037),'glove',g,N=12,H=5)
    for i in range(3):
        y=.863+i*.032
        loft([(y-.014,.062,.027,0),(y-.011,.078,.038,0),(y+.011,.078,.038,0),(y+.014,.068,.026,0)],'glove',g,x,.053,N=12,power=.55)
        tube([(x-.058,y-.012,.082),(x,y-.013,.091),(x+.058,y-.012,.082)],.0026,'seam',g)
    oval((x-.069*s,.899,.014),(.029,.066,.036),'glove','thumb'+k,ang=-s*.24)
    tube([(x-.066,.926,-.055),(x,.93,-.079),(x+.066,.926,-.055)],.006,'laces',g)


# Facial planes, recessed eye sockets, cheekbones and fitted half visor.
loft([(1.573,.078,.076,0),(1.661,.069,.069,-.009),(1.73,.059,.061,-.01)],'skin','neck')
loft([(1.621,.089,.083,0),(1.663,.081,.078,0),(1.676,.075,.071,0)],'rubber','neck')
H='head'
def skull(p,a,i):
    p.z-=.008*math.exp(-((abs(p.x)-.033)/.018)**2-((p.y-1.787)/.013)**2)*max(0,cos(a))
    return p
loft([(1.678,.026,.026,.064),(1.687,.047,.051,.045),(1.7,.064,.066,.03),
      (1.719,.075,.077,.017),(1.735,.077,.085,.008),(1.752,.081,.092,.001),
      (1.768,.084,.096,-.002),(1.778,.083,.095,-.004),(1.787,.082,.094,-.004),
      (1.797,.082,.097,-.003),(1.806,.083,.099,-.003),(1.827,.086,.10,-.004),
      (1.86,.083,.096,-.01),(1.89,.067,.08,-.01),(1.911,.028,.043,-.01)],
     'skin',lambda p:mix('jaw',H,(p.y-1.707)/.03),N=36,power=.85,detail=skull)
loft([(1.742,.008,.006,.096),(1.749,.015,.014,.103),(1.755,.013,.014,.104),
      (1.765,.011,.012,.099),(1.792,.009,.01,.092),(1.806,.007,.006,.089)],'skin',H,N=14)
for s in (-1,1):
    oval((s*.081,1.754,-.013),(.014,.033,.02),'skin',H)
    oval((s*.013,1.749,.102),(.009,.007,.008),'skin',H)
    oval((s*.011,1.745,.108),(.004,.002,.003),'shadow',H,8,4)
    oval((s*.032,1.786,.081),(.016,.0055,.006),'eye',H)
    oval((s*.031,1.786,.086),(.0054,.005,.0025),'iris',H)
    oval((s*.031,1.786,.088),(.0033,.0038,.001),'pupil',H,8,4)
    oval((s*.031+.0015,1.788,.089),(.0011,.0011,.0009),'laces',H,6,4)
    tube([(s*.014,1.784,.089),(s*.024,1.79,.088),(s*.035,1.791,.087),(s*.049,1.788,.081)],.0014,'brow',H)
    tube([(s*.02,1.782,.088),(s*.032,1.78,.086),(s*.047,1.784,.081)],[.001,.002,.001],'skin',H)
    tube([(s*.009,1.797,.096),(s*.023,1.799,.094),(s*.041,1.802,.09),(s*.056,1.798,.08)], [.003,.005,.004,.001],'brow',H)
    tube([(s*.025,1.716,.094),(s*.01,1.723,.098),(0,1.722,.099)],.0027,'lip','jaw')
    tube([(s*.022,1.718,.094),(s*.011,1.717,.099),(0,1.717,.10)],.0014,'shadow','jaw')
oval((0,1.714,.096),(.018,.004,.005),'lip','jaw')
# Optional hair groups are selected by the player editor in the browser.
oval((0,1.757,-.078),(.086,.059,.045),'hair',H,18)
for s in (-1,1):
    for j in range(5):
        x=s*(.01+j*.015)
        for m,y in [('flow',1.671),('long',1.605)]:
            tube([(x,1.78,-.088),(x*1.19,1.729,-.087),(x*1.34,y+.017,-.094),(x*1.49,y+.008*sin(j),-.124)],
                  [.026,.024,.019,.003],m,H,8)
        oval((x*1.21,1.718+.012*sin(j),-.087),(.026,.037,.031),'curls',H,9,5)
    tube([(s*.074,1.752,.032),(s*.068,1.715,.057),(s*.045,1.694,.078),(0,1.688,.085)],
         [.01,.017,.021,.024],'beard','jaw',10)
oval((0,1.691,.087),(.036,.018,.016),'chin','jaw')
oval((0,1.68,.057),(.07,.048,.05),'full','jaw')
# Injection moulded helmet, vents and clear shield.
loft([(1.807,.097,.118,-.005),(1.816,.106,.13,-.005),(1.83,.109,.131,-.006),
      (1.857,.108,.129,-.007),(1.89,.097,.116,-.008),(1.917,.075,.092,-.009),
      (1.932,.048,.055,-.01),(1.939,.016,.017,-.01)],['seam']+['helmet']*6,H,N=36,power=.9)
for s in [-1,1]:
    for j in range(2):
        a=.022+j*.041
        tube([(s*a,1.844,.118-j*.012),(s*a,1.898-j*.013,.085-j*.008),(s*a,1.932-j*.018,.026),
              (s*a,1.929-j*.018,-.052),(s*a,1.88-j*.014,-.112)],.009,'helmet',H,9)
        oval((s*(.019+j*.036),1.865,.116-j*.01),(.009,.005,.006),'seam',H,10,5)
    oval((s*.088,1.793,-.052),(.023,.052,.07),'helmet',H)
    oval((s*.098,1.776,-.004),(.013,.047,.041),'helmet',H)
    oval((s*.109,1.763,-.008),(.004,.014,.016),'seam',H)
    oval((s*.11,1.793,.021),(.005,.007,.007),'steel',H)
    tube([(s*.102,1.804,.032),(s*.094,1.757,.047),(s*.074,1.708,.051),(s*.049,1.675,.046),(0,1.67,.046)],.005,'seam',H)
    for j in range(3):
        oval((s*.104,1.849,-.045+j*.025),(.006,.005,.01),'rubber',H,8,5)
# Rear helmet number on the shell.
strip([[(-.11*sin(a),1.821+i*.011,-.007-.134*cos(a)+i*.0008) for a in [(j-4)*.09 for j in range(9)]] for i in range(5)],'digits',H)
oval((0,1.796,-.103),(.082,.044,.035),'helmet',H,18)
tube([(.103*sin(a),1.817,.132*cos(a)) for a in [-1.1+j*.11 for j in range(21)]],.004,'helmet',H)
strip([[ (.116*sin(a),1.757+i*.014+.016*sin(a)**2,.141*cos(a)+.003) for a in [-1.34+j*2.68/30 for j in range(31)]] for i in range(5)],'visor',H)
tube([(.116*sin(a),1.757+.016*sin(a)**2,.141*cos(a)+.003) for a in [-1.34+j*2.68/30 for j in range(31)]],.001,'steel',H,5)

# Stick with a bent, rockered blade. The top grip is at 1.425 m.
def along(t): return blade+shaft*t
tube([along(t) for t in (0,.12,.22,.8,1.303,1.485)], [.011,.012,.013,.014,.014,.014],'shaft','stick',6)
tube([along(t) for t in (1.35,1.47,1.476,1.495)], [.015,.015,.021,.021],'tape','stick',9)
for t in (.32,.35,.37,.97,.99):
    tube([along(t),along(t+.009)],.0144,'steel','stick',8)
prev=None
for j in range(17):
    t=j/16; x=blade.x-.292*t
    z=blade.z+.055*t**2; y=.036+.014*t**4
    a=.035*(1 if j<16 else .74)
    ring=[vert((x,y+dy*a,z+dz*.009),'stick') for dy,dz in [(-1,-.6),(-.9,-1),(.89,-1),(1,-.6),(1,.6),(.89,1),(-.9,1),(-1,.6)]]
    if prev: bridge(prev,ring,'blade' if j<5 else 'tape',True,True,False)
    else: face(ring,'blade')
    prev=ring
face(prev[::-1],'tape')

mesh=bpy.data.meshes.new('Pro equipment')
mesh.from_pydata(verts,[],faces); mesh.update()
obj=bpy.data.objects.new('Skater kit',mesh)
bpy.context.collection.objects.link(obj)
obj.parent=rig
for mat in mats.values(): mesh.materials.append(mat)
lookup={name:i for i,name in enumerate(mats)}
uv=mesh.uv_layers.new(name='Kit')
for p,slot,sm in zip(mesh.polygons,slots,smooth):
    p.material_index=lookup[slot];p.use_smooth=sm
    for i in p.loop_indices: uv.data[i].uv=uvs[mesh.loops[i].vertex_index]
groups={n:obj.vertex_groups.new(name=n) for n in bones}
for i,wt in enumerate(weights):
    for n,value in wt.items():
        if value>0: groups[n].add([i],value,'REPLACE')
mod=obj.modifiers.new('Skating rig','ARMATURE'); mod.object=rig


# Analytic two-link IK. Solve in world space and bake local rotations, so
# the exported skater has no dependency on Blender constraints or drivers.
def joint(origin,end,pole,a,b):
    d=end-origin
    length=min(a+b-.0001,max(abs(a-b)+.001,d.length))
    axis=d.normalized()
    mid=(length**2+a*a-b*b)/(2*length)
    perp=(V(pole)-axis*axis.dot(V(pole))).normalized()
    return origin+axis*mid+perp*sqrt(max(0,a*a-mid*mid))
def align(a,b): return a.normalized().rotation_difference(b.normalized()).to_matrix().to_4x4()
def ease(t):
    t=clamp(t)
    return t*t*(3-2*t)
def cycle(name,t):
    theta=2*pi*t
    c=cos(theta); h=sin(theta)
    skating=name in ('Stride','Reverse','CrossLeft','CrossRight')
    cross={'CrossLeft':1,'CrossRight':-1}.get(name,0)
    reverse=name=='Reverse'
    brake=name=='Brake'
    idle=name=='Idle'
    show=name=='Salute'
    shot=name=='Windup'
    reach=name=='Reach'
    guard=name=='Guard'
    check=name=='Check'
    sweep=name=='Handle'
    follow=name=='Release'
    rise=.962 if idle or show else .786 if brake or check else .817 if skating else .881
    rise+=.021*sin(2*theta-.8) if skating else .007*h
    sway=(-.069*c if skating else .013*h)+cross*.073
    hip=V((sway,rise,-.069 if not idle else -.027))
    lean=.17 if idle or show else .62 if check else .38 if reverse else .49 if skating or reach else .33
    twist=-.16+.16*h if skating else .44 if shot else -.5 if follow else -.22+.17*c if sweep else -.26+.06*h
    sideslip=.23*cross+(.085*c if skating else 0)
    transforms={}
    def put(n,p,rot):
        transforms[n]=tf(p,rot)@T(-bones[n][0])
    def pivot(n):
        return transforms[bones[n][2]]@bones[n][0]
    transforms['root']=M.Identity(4)
    put('hips',hip,R('Y',-.06*h if skating else 0)@R('X',lean*.21))
    put('spine',pivot('spine'),R('Z',-.45*sideslip)@R('Y',twist*.54)@R('X',lean*.71))
    put('chest',pivot('chest'),R('Z',-sideslip)@R('Y',twist)@R('X',lean+.023*c))
    put('neck',pivot('neck'),R('X',lean*.51))
    put('head',pivot('head'),R('Y',.25*h if idle else -.39 if reverse else -.06*h)@R('X',-.18 if show else .084+.049*c))
    put('jaw',pivot('jaw'),transforms['head'].to_quaternion().to_matrix().to_4x4()@R('X',.022*(h+1)))
    for s in (-1,1):
        k=side(s)
        start=pivot('thigh'+k)
        phase=(t+(.5 if s==1 else 0))%1
        push=ease(phase/.55)*(1-ease((phase-.55)/.42))
        recovery=sin(pi*clamp((phase-.55)/.45))**2
        yaw=s*.155
        x=s*(.16 if idle else .285 if brake else .235)
        z=(.092 if idle else .118)*s
        lift=0; pitch=0; roll=0
        if skating:
            x=s*(.055+.407*push-.017*recovery)
            z=.093-.349*push
            yaw=s*(.055+.55*push)
            roll=-s*.32*push
            pitch=.23*recovery
            lift=.104*recovery
            if reverse:
                x=s*(.133+.276*push)
                z=-.126+.312*push
                yaw=-s*.54*sin(phase*2*pi)
                pitch=0; lift=0
            if cross:
                if s==-cross:
                    x+=cross*(.23*(1-push)+.106*recovery)
                    lift+=.094*recovery
                    z+=.084
                else:
                    x+=cross*.041
                    z-=.077
                roll=-cross*.22
        if brake:
            yaw=.06*s; roll=.34; z=.087*s
        if shot or follow: x=s*.315; z=-s*.15
        footRot=R('Y',yaw)@R('Z',roll)@R('X',pitch)
        end=V((x,.14*cos(roll)+lift+.186*sin(pitch),z))
        # Stay within reach when a skate extends on a deep edge.
        delta=end-start
        radius=sqrt(max(0,.889**2-delta.y**2))
        scale=min(1,radius/max(.001,sqrt(delta.x**2+delta.z**2)))
        end.x=start.x+delta.x*scale; end.z=start.z+delta.z*scale
        knee=joint(start,end,(.25*s+sin(yaw),0,1),.445,.445)
        down=V((0,-1,0))
        put('thigh'+k,start,align(down,knee-start)@R('Y',yaw*.58))
        put('shin'+k,knee,align(down,end-knee)@R('Y',yaw*.7))
        put('skate'+k,end,footRot)
    # Both glove centres lie on the same moving shaft. Animate the heel
    # through a C-shaped sweep and unload the wrists on release.
    heel=V((.376+.06*h if skating else .38,.036,.55+.025*c))
    grip=V((-.254+sway,.0,.424+.018*h))
    if idle:
        heel=V((.48,.036,.36)); grip=V((-.145,.0,.318))
    if sweep:
        heel.x=.328+.335*h; heel.z=.56+.08*c; grip.x=-.16+.197*h
    if check: heel=V((.48,.25,.29))
    if reach: heel=V((.22,.047,1.0)); grip=V((-.083,0,.451))
    if show: heel=V((1.06,1.86,.29)); grip=V((-.214,1.826,.302))
    if shot: heel=V((.998,.668,-.53)); grip=V((-.005,1.183,.27))
    if follow: heel=V((-.527,.869,1.425)); grip=V((-.249,1.335,.274))
    if show or shot or follow:
        heel=grip+(heel-grip).normalized()*1.425
    else:
        grip.y=heel.y+sqrt(max(.01,1.425**2-(heel.x-grip.x)**2-(heel.z-grip.z)**2))
    direction=(grip-heel).normalized()
    stickRot=align(shaft,direction)
    put('stick',heel,stickRot)
    for s in (-1,1):
        k=side(s)
        put('collar'+k,pivot('collar'+k),transforms['chest'].to_quaternion().to_matrix().to_4x4()@R('Y',-.065*s))
        sh=pivot('upper'+k)
        # Slide bottom hand up the stick to preserve elbow flexion.
        d=sh-heel
        mid=d.dot(direction)
        contact=mid-sqrt(max(0,.615**2-(d-direction*mid).length_squared))
        wrist=grip if s<0 else heel+direction*min(1.29,max(.971,contact))
        if guard: wrist=V((s*.148,1.449+.06*s*h,.45+.105*s*c))
        elbow=joint(sh,wrist,(s*.91,-.71,-.72),.322,.345)
        put('upper'+k,sh,align(down,elbow-sh))
        put('fore'+k,elbow,align(down,wrist-elbow))
        put('glove'+k,wrist,align(V((1,0,0)),-direction) if not guard else R('X',-.58))
        for i in range(4):
            n='finger%d'%i+k
            put(n,pivot(n),transforms['glove'+k].to_quaternion().to_matrix().to_4x4()@R('X',(.15 if guard else .04)*(1+c)))
        transforms['thumb'+k]=transforms['glove'+k]
    return transforms

rig.animation_data_create()
rests={b.name:b.matrix_local.copy() for b in arm.bones}
def bake(name,frames):
    action=bpy.data.actions.new(name)
    action.use_fake_user=True
    rig.animation_data.action=action
    last={}
    for frame in range(frames+1):
        world=cycle(name,frame/frames)
        for n,(_,_,parent) in bones.items():
            p=rig.pose.bones[n]
            delta=world[parent].inverted()@world[n] if parent else world[n]
            local=rests[n].inverted()@B@delta@B.inverted()@rests[n]
            loc,q,_=local.decompose()
            if n in last and last[n].dot(q)<0: q.negate()
            last[n]=q
            p.location=loc; p.rotation_quaternion=q
            p.keyframe_insert('location',frame=frame+1,group=n)
            p.keyframe_insert('rotation_quaternion',frame=frame+1,group=n)
    return action
actions={n:bake(n,f) for n,f in [('Idle',90),('Ready',60),('Stride',30),('Reverse',36),('CrossLeft',30),('CrossRight',30),
    ('Brake',24),('Handle',24),('Windup',16),('Release',16),('Reach',16),('Salute',32),('Guard',24),('Check',18)]}
rig.animation_data.action=actions['Stride']
scene.frame_start=1; scene.frame_end=31; scene.frame_set(1)
scene.render.fps=30
for f,n in [(1,'Load'),(9,'Push'),(16,'Transfer'),(23,'Recovery')]:
    scene.timeline_markers.new(n,frame=f)
# Open the source in a three-quarter material view, with the action editor ready.
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        view=area.spaces.active
        view.region_3d.view_distance=3.3
        view.region_3d.view_location=(0,0,.93)
        view.region_3d.view_rotation=(M.Rotation(.55,4,'Z')@M.Rotation(1.47,4,'X')).to_quaternion()
        view.shading.type='MATERIAL'
        view.overlay.show_floor=False
        view.overlay.show_axis_x=False
        view.overlay.show_axis_y=False
    if area.type=='DOPESHEET_EDITOR':
        area.spaces.active.ui_mode='ACTION'
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art/Skater.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(root/'site/assets/skater.glb'),export_format='GLB',
    export_animations=True,export_animation_mode='ACTIONS',export_optimize_animation_size=True,
    export_anim_slide_to_zero=True,export_force_sampling=True,export_frame_range=False)
print('Rig',len(bones),'bones',len(verts),'vertices',len(actions),'actions')




