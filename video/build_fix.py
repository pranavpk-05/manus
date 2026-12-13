import subprocess
from pathlib import Path
R=Path('/home/ubuntu/express/video');G=R/'graphics';S=R/'storyboard';O=R/'scenes';FPS=30
def run(c): subprocess.run([str(x) for x in c],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
def inp(p,d): return ['-loop','1','-framerate','30','-t',str(d),'-i',str(p)]
def zoom(d): return f"scale=1920:1080,zoompan=z='min(1.0+0.00035*on,1.055)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=1920x1080:fps=30"
# Home still
run(['ffmpeg','-y','-loglevel','error',*inp(S/'13-home-cards.png',16.5),'-vf',zoom(16.5)+',format=yuv420p','-t','16.5','-r',str(FPS),'-c:v','libx264','-preset','medium','-crf','18','-pix_fmt','yuv420p',str(O/'s2.mp4')])
# Speak still sequence: hospital, repair, water, preview
cmd=['ffmpeg','-y','-loglevel','error']
for p,d in [(S/'02-speak-hospital.png',5.0),(S/'14-speak-repair-full.png',5.0),(S/'11-speak-water.png',7.5),(S/'12-speak-preview-water.png',8.5)]: cmd+=inp(p,d)
cmd+=['-loop','1','-framerate','30','-t','26','-i',str(G/'l3-01.png')]
fc=('[0:v]'+zoom(5.0)+'[a];[1:v]'+zoom(5.0)+'[b];[2:v]'+zoom(7.5)+'[c];[3:v]'+zoom(8.5)+'[d];'
    '[a][b][c][d]concat=n=4:v=1:a=0[base];'
    '[4:v]format=rgba,fade=t=in:st=1:d=0.6:alpha=1,fade=t=out:st=24.1:d=0.6:alpha=1[l];'
    '[base][l]overlay=0:0:format=auto,format=yuv420p[v]')
cmd+=['-filter_complex',fc,'-map','[v]','-t','26','-r',str(FPS),'-c:v','libx264','-preset','medium','-crf','18','-pix_fmt','yuv420p',str(O/'s3.mp4')]
run(cmd)
print('fixed')
# Respond: interaction, then clean numbered steps (no lower-third covering conditions)
cmd=['ffmpeg','-y','-loglevel','error','-i',str(R/'footage'/'04-respond.mp4')]
cmd+=inp(S/'06-respond-result.png',10.2)
fc=('[0:v]trim=0:8.8,setpts=PTS-STARTPTS,scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,setsar=1,fps=30[a];'
    '[1:v]'+zoom(10.2)+'[b];[a][b]concat=n=2:v=1:a=0,format=yuv420p[v]')
cmd+=['-filter_complex',fc,'-map','[v]','-t','19','-r','30','-c:v','libx264','-preset','medium','-crf','18','-pix_fmt','yuv420p',str(O/'s5.mp4')]
run(cmd)
print('respond fixed')
