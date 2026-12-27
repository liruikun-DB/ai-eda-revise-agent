from PIL import Image, ImageDraw
import os
d = r"D:\LCEDA\ai-eda-revise-agent\video\public\images"
names = ["555-after-desig.png","555-after-pour.png","555-after-prog.png","555-before-gndfix.png","555-pour-after.png","555-routed-top.png","555-u1c1-zoom.png","b3-routed-top.png"]
W,H = 560, 460
sheet = Image.new("RGB", (W*4, (H+26)*2), (15,15,20))
dr = ImageDraw.Draw(sheet)
for i,n in enumerate(names):
    im = Image.open(os.path.join(d,n)).convert("RGB")
    im.thumbnail((W,H))
    x = (i%4)*W; y=(i//4)*(H+26)
    sheet.paste(im, (x, y+26))
    dr.text((x+6,y+6), n, fill=(255,255,255))
sheet.save(r"D:\LCEDA\ai-eda-revise-agent\video\work\ref\stages-sheet.jpg", quality=88)
p = r"D:\视频剪辑\_work\555video\v10\grab\sch-full.png"
im = Image.open(p); print("sch", im.size, im.mode)
im.convert("RGB").resize((1300, int(1300*im.size[1]/im.size[0]))).save(r"D:\LCEDA\ai-eda-revise-agent\video\work\ref\sch-view.jpg", quality=90)
