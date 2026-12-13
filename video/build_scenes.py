#!/usr/bin/env python3
"""Build the eight EXPRESS presentation scenes at 1920x1080/30fps."""
import subprocess
from pathlib import Path

ROOT = Path('/home/ubuntu/express/video')
FOOT = ROOT / 'footage'
GFX = ROOT / 'graphics'
STILL = ROOT / 'storyboard'
OUT = ROOT / 'scenes'
OUT.mkdir(exist_ok=True)
FPS = 30
W, H = 1920, 1080


def run(cmd):
    print('RUN', ' '.join(str(c) for c in cmd[:8]), '...')
    subprocess.run([str(c) for c in cmd], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def norm(src):
    return f'scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},setsar=1,fps={FPS}'


def still_input(path, dur):
    return ['-loop', '1', '-framerate', '30', '-t', f'{dur}', '-i', str(path)]


def zoom(dur):
    frames = int(dur * FPS) + 2
    return (f"scale={W}:{H},zoompan=z='min(1.0+0.00035*on,1.055)':"
            f"x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s={W}x{H}:fps={FPS}")


def overlay_l3(base, l3, dur, fade_in=1.0):
    st = max(0.1, dur - 1.9)
    fc = (f'[0:v]{base}[b];'
          f'[1:v]format=rgba,fade=t=in:st={fade_in}:d=0.6:alpha=1,'
          f'fade=t=out:st={st}:d=0.6:alpha=1[l];'
          f'[b][l]overlay=0:0:format=auto,format=yuv420p[v]')
    return fc


def build_simple(name, dur, video_args, vf, l3=None):
    cmd = ['ffmpeg', '-y', '-loglevel', 'error', *video_args]
    if l3:
        cmd += ['-loop', '1', '-framerate', '30', '-t', f'{dur}', '-i', str(GFX / l3)]
        fc = overlay_l3(vf, l3, dur)
        cmd += ['-filter_complex', fc, '-map', '[v]']
    else:
        cmd += ['-vf', vf + ',format=yuv420p']
    cmd += ['-t', f'{dur}', '-r', str(FPS), '-c:v', 'libx264', '-preset', 'medium',
            '-crf', '18', '-pix_fmt', 'yuv420p', str(OUT / f'{name}.mp4')]
    run(cmd)


# 1 Opening card
build_simple('s1', 15.0, still_input(GFX / 'card-open.png', 15.0), zoom(15.0))

# 2 Home: real footage, gently slowed, hold last frame
vf = f'{norm(FOOT / "01-home.mp4")},setpts=PTS/1.2,tpad=stop_mode=clone:stop_duration=6.8,trim=0:16.5,setpts=PTS-STARTPTS'
build_simple('s2', 16.5, ['-i', str(FOOT / '01-home.mp4')], vf)

# 3 Speak: hospital suggestions -> repair still -> water message -> preview still
dur = 26.0
cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-i', str(FOOT / '02-speak.mp4')]
cmd += still_input(STILL / '03-speak-repair.png', 4.6)
cmd += still_input(STILL / '04-speak-preview.png', 9.1)
cmd += ['-loop', '1', '-framerate', '30', '-t', f'{dur}', '-i', str(GFX / 'l3-01.png')]
fc = (
    f'[0:v]trim=0:4.5,setpts=PTS-STARTPTS,{norm("")}[a];'
    f'[1:v]{zoom(4.6)}[b];'
    f'[0:v]trim=6.0:13.9,setpts=PTS-STARTPTS,{norm("")}[c];'
    f'[2:v]{zoom(9.1)}[d];'
    f'[a][b][c][d]concat=n=4:v=1:a=0[base];'
    f'[3:v]format=rgba,fade=t=in:st=1.0:d=0.6:alpha=1,fade=t=out:st=24.1:d=0.6:alpha=1[l];'
    f'[base][l]overlay=0:0:format=auto,format=yuv420p[v]'
)
cmd += ['-filter_complex', fc, '-map', '[v]', '-t', str(dur), '-r', str(FPS),
        '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', str(OUT / 's3.mp4')]
run(cmd)

# 4 Show: upload footage, then result still with slow push-in
dur = 19.5
cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-i', str(FOOT / '03-show.mp4')]
cmd += still_input(STILL / '05-show-result.png', 10.5)
cmd += ['-loop', '1', '-framerate', '30', '-t', f'{dur}', '-i', str(GFX / 'l3-02.png')]
fc = (f'[0:v]trim=0:9.0,setpts=PTS-STARTPTS,{norm("")}[a];'
      f'[1:v]{zoom(10.5)}[b];'
      f'[a][b]concat=n=2:v=1:a=0[base];'
      f'[2:v]format=rgba,fade=t=in:st=1.0:d=0.6:alpha=1,fade=t=out:st=17.6:d=0.6:alpha=1[l];'
      f'[base][l]overlay=0:0:format=auto,format=yuv420p[v]')
cmd += ['-filter_complex', fc, '-map', '[v]', '-t', str(dur), '-r', str(FPS),
        '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', str(OUT / 's4.mp4')]
run(cmd)

# 5 Respond: full simplified-steps interaction, hold
vf = f'{norm(FOOT / "04-respond.mp4")},tpad=stop_mode=clone:stop_duration=3.0,trim=0:19.0,setpts=PTS-STARTPTS'
build_simple('s5', 19.0, ['-i', str(FOOT / '04-respond.mp4')], vf, 'l3-03.png')

# 6 Learn: lesson player, gently slowed
vf = f'{norm(FOOT / "05-learn.mp4")},setpts=PTS/1.05,tpad=stop_mode=clone:stop_duration=4.1,trim=0:20.0,setpts=PTS-STARTPTS'
build_simple('s6', 20.0, ['-i', str(FOOT / '05-learn.mp4')], vf, 'l3-04.png')

# 7 Studio graph -> offline board
dur = 23.5
cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-i', str(FOOT / '06-studio.mp4'), '-i', str(FOOT / '07-offline.mp4')]
cmd += ['-loop', '1', '-framerate', '30', '-t', f'{dur}', '-i', str(GFX / 'l3-05.png'), '-loop', '1', '-framerate', '30', '-t', f'{dur}', '-i', str(GFX / 'l3-06.png')]
fc = (f'[0:v]trim=0:8.0,setpts=PTS-STARTPTS,{norm("")}[a];'
      f'[1:v]trim=0:9.4,setpts=PTS-STARTPTS,{norm("")}[b];'
      f'[a][b]concat=n=2:v=1:a=0,tpad=stop_mode=clone:stop_duration=6.1,trim=0:{dur},setpts=PTS-STARTPTS[base];'
      f'[2:v]format=rgba,fade=t=in:st=1.0:d=0.6:alpha=1,fade=t=out:st=7.8:d=0.6:alpha=1[l5];'
      f'[3:v]format=rgba,fade=t=in:st=8.6:d=0.6:alpha=1,fade=t=out:st=21.6:d=0.6:alpha=1[l6];'
      f'[base][l5]overlay=0:0:format=auto[t1];'
      f'[t1][l6]overlay=0:0:format=auto,format=yuv420p[v]')
cmd += ['-filter_complex', fc, '-map', '[v]', '-t', str(dur), '-r', str(FPS),
        '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', str(OUT / 's7.mp4')]
run(cmd)

# 8 Closing card
build_simple('s8', 11.0, still_input(GFX / 'card-end.png', 11.0), zoom(11.0))

print('SCENES DONE')
