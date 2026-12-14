from pathlib import Path
__file__ = str(Path.cwd()/'art/player.py')
exec(Path(__file__).read_text().split('rig.animation_data_create()')[0])
for mode in ['Ready','Stride','Idle','Reverse','CrossLeft','CrossRight','Handle','Release','Windup','Reach','Check','Guard','Salute','Brake']:
    delta=[[],[]]; heights=[[],[]]; grip=0
    for i in range(60):
        pose=cycle(mode,i/60)
        for j,s in enumerate([-1,1]):
            k=side(s); w=bones['glove'+k][0]
            delta[j].append((pose['glove'+k]@w-pose['fore'+k]@w).length)
            heights[j].append(min((pose['skate'+k]@V((s*.1,0,z))).y for z in [-.04,.133]))
            if mode!='Guard':grip=max(grip,(pose['glove'+k]@w-pose['stick']@along(0)).cross(pose['stick']@along(1)-pose['stick']@along(0)).length)
    assert grip<.001 and max(max(d) for d in delta)<.001 and min(min(d) for d in heights)>-.001, mode
    print(mode,'wrist max mm',*[round(1000*max(d)) for d in delta],'blades max min',*[(round(1000*max(d)),round(1000*min(d))) for d in heights],'contact',round(grip*1000))


