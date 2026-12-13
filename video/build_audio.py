#!/usr/bin/env python3
"""Build the voice track and final ducked mix for the EXPRESS video."""
import subprocess
from pathlib import Path

ROOT = Path('/home/ubuntu/express/video')
AUD = ROOT / 'audio'
TOTAL = 147.0
# Narration cue starts, aligned to scene starts + 1.0 s
CUES = [1.0, 15.5, 31.5, 57.0, 76.0, 94.5, 114.0, 137.0]


def run(cmd):
    subprocess.run([str(c) for c in cmd], check=True)


# 1) Voice track
inputs = []
for i in range(1, 9):
    inputs += ['-i', str(AUD / f'narr-{i:02d}.wav')]
fc = []
for i, cue in enumerate(CUES):
    ms = int(round(cue * 1000))
    fc.append(f'[{i}:a]aresample=48000,aformat=channel_layouts=stereo,'
              f'adelay={ms}|{ms}[a{i}]')
fc.append(''.join(f'[a{i}]' for i in range(8)) +
          'amix=inputs=8:normalize=0,apad=whole_dur=147[voice]')
run(['ffmpeg', '-y', '-loglevel', 'error', *inputs,
     '-filter_complex', ';'.join(fc), '-map', '[voice]', '-t', str(TOTAL),
     '-c:a', 'pcm_s16le', str(AUD / 'voice.wav')])

# 2) Music bed: trim, gentle fades, duck under voice
run(['ffmpeg', '-y', '-loglevel', 'error',
     '-i', str(AUD / 'bgm.mp3'), '-i', str(AUD / 'voice.wav'),
     '-filter_complex',
     f'[0:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:{TOTAL},'
     'volume=0.30,afade=t=in:st=0:d=2,afade=t=out:st=143:d=4[music];'
     '[1:a]aresample=48000,aformat=channel_layouts=stereo,asplit=2[voice][side];'
     '[music][side]sidechaincompress=threshold=0.025:ratio=7:attack=25:release=650[duck];'
     '[voice][duck]amix=inputs=2:normalize=0,'
     'loudnorm=I=-16:TP=-1.5:LRA=7[out]',
     '-map', '[out]', '-t', str(TOTAL), '-c:a', 'pcm_s16le', str(AUD / 'mix.wav')])
print('AUDIO DONE')
