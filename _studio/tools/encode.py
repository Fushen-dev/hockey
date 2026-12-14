"""Encode a 30 fps review movie of the real Three.js player with Blender 5.2."""
import bpy
from pathlib import Path
base=Path.cwd()/'reports'
folder=base/'sequence'
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
r=s.render
r.resolution_x=1280
r.resolution_y=720
r.resolution_percentage=100
r.fps=30
s.frame_start=1
s.frame_end=240
s.view_settings.view_transform='Standard'
seq=s.sequence_editor_create()
clip=seq.strips.new_image('Skating',str(folder/'0.jpg'),channel=1,frame_start=1)
for i in range(1,240):
    clip.elements.append(f'{i}.jpg')
clip.frame_final_duration=240
r.use_sequencer=True
r.image_settings.media_type='VIDEO'
r.ffmpeg.format='MPEG4'
r.ffmpeg.codec='H264'
r.ffmpeg.constant_rate_factor='HIGH'
r.filepath=str(base/'Skater-preview.mp4')
bpy.ops.render.render(animation=True)
