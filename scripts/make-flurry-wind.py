"""Reproducible painted-style transparent wind sprite for the persistent Flurry orbit."""
from PIL import Image, ImageDraw, ImageFilter
from pathlib import Path
import math

S = 512
center = S / 2
# Air streams sweep along curved, tapered paths. The radii and phase variation
# make the tails irregular, rather than a solid geometric status ring.
def strand(radius, phase, spread, width, color, opacity, wave, mask):
    for i in range(210):
        t0, t1 = i/210, (i+1)/210
        pts=[]
        for sign, ts in [(1,(t0,t1)),(-1,(t1,t0))]:
            for t in ts:
                a=phase+spread*t
                r=radius+wave*math.sin(2.1*math.pi*t+phase)+4*math.sin(6*math.pi*t)
                w=width*((math.sin(math.pi*t)**.65)*(.38+.62*t))
                r+=sign*w
                pts.append((center+r*math.cos(a),center+r*math.sin(a)))
        alpha=int(opacity*(math.sin(math.pi*((t0+t1)/2))**.62)*(.38+.62*t1))
        ImageDraw.Draw(mask).polygon(pts,fill=(*color,alpha))

base=Image.new('RGBA',(S,S))
for args in [
 (188,-2.55,2.54,21,(68,182,210),98,9),
 (195,-2.35,2.30,13,(140,225,239),164,7),
 (199,-2.02,1.91,6,(217,255,253),222,5),
 (171,-2.20,1.67,12,(73,163,184),100,12),
 (183,-2.72,2.3,3.5,(225,249,237),166,6),
 (209,-1.66,1.42,3.2,(199,250,250),185,5),
 (163,-1.9,1.42,3.3,(173,242,244),124,13),
 (217,-1.5,1.4,2.7,(126,213,228),117,7),
 (180,-2.8,1.2,2.5,(156,231,241),93,9),
]:
    layer=Image.new('RGBA',(S,S));strand(*args,layer)
    base=Image.alpha_composite(base,layer)
glow=base.filter(ImageFilter.GaussianBlur(9))
glow.putalpha(glow.getchannel('A').point(lambda a:int(a*.8)))
sprite=Image.alpha_composite(glow,base).resize((256,256),Image.Resampling.LANCZOS)
sprite.save(Path(__file__).resolve().parent.parent/'src/modules/battle-view/fx/flurry-wind.webp',quality=89,method=6)
