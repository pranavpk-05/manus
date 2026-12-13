#!/usr/bin/env python3
"""Crossfade scenes and mux the narration/music mix into the final MP4."""
import subprocess
from pathlib import Path

ROOT = Path('/home/ubuntu/express/video')
SC = ROOT / 'scenes'
OUT = ROOT / 'EXPRESS-presentation.mp4'
FPS = 30
DUR = [15.0, 16.5, 26.0, 19.5, 19.0, 20.0, 23.5, 11.0]
XF = 0.5

inputs = []
for i in range(1, 9):
    inputs += ['-i', str(SC / f's{i}.mp4')]
inputs += ['-i', str(ROOT / 'audio' / 'mix.wav')]

fc = []
prev = '[0:v]'
total = 0.0
for i in range(1, 8):
    total += DUR[i - 1]
    offset = total - XF * i
    out = f'[v{i}]'
    fc.append(f'{prev}[{i}:v]xfade=transition=fade:duration={XF}:offset={offset:.3f}{out}')
    prev = out
fc.append(f'{prev}fade=t=out:st=146.2:d=0.8,format=yuv420p[vout]')

cmd = ['ffmpeg', '-y', '-loglevel', 'error', *inputs,
       '-filter_complex', ';'.join(fc),
       '-map', '[vout]', '-map', '8:a',
       '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p',
       '-r', str(FPS), '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2',
       '-t', '147', '-movflags', '+faststart', str(OUT)]
subprocess.run([str(c) for c in cmd], check=True)
print('WROTE', OUT)
