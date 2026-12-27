from PIL import Image
import numpy as np, os, json
src = r"D:\视频剪辑\_work\555video\v10\grab\sch-full.png"
dst = r"D:\LCEDA\ai-eda-revise-agent\video\public\images\555-schematic.png"
im = Image.open(src).convert("RGBA")
a = np.array(im)
print("size", im.size, "alpha min/max/mean", a[...,3].min(), a[...,3].max(), round(float(a[...,3].mean()),2))
ys,xs = np.where(a[...,3] > 20)
print("content bbox", xs.min(), xs.max(), ys.min(), ys.max())
# white box lines: near-equal high RGB with decent alpha
r,g,b,al = a[...,0].astype(int),a[...,1].astype(int),a[...,2].astype(int),a[...,3].astype(int)
white = (al>120) & (r>170)&(g>170)&(b>170)&(abs(r-g)<25)&(abs(g-b)<25)
# dilate & label via scipy? no scipy maybe; use simple projection to find long horizontal/vertical runs
rows = white.sum(axis=1); cols = white.sum(axis=0)
print("row peaks:", [(int(i), int(rows[i])) for i in np.where(rows>300)[0]][:40])
print("col peaks:", [(int(i), int(cols[i])) for i in np.where(cols>150)[0]][:40])
im.save(dst, optimize=True)
print("saved", dst, os.path.getsize(dst))
