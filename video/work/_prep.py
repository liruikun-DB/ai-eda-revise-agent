from PIL import Image
import shutil, os
pub = r"D:\LCEDA\ai-eda-revise-agent\video\public"
os.makedirs(os.path.join(pub,"video"), exist_ok=True)
shutil.copy2(r"D:\视频剪辑\_work\555video\v5\out\3d_turntable.mp4", os.path.join(pub,"video","3d-turntable.mp4"))
shutil.copy2(r"D:\视频剪辑\_work\555video\v10\grab\pcb-3d.png", os.path.join(pub,"images","pcb-3d.png"))
names = ["555-place.png","555-route.png","555-after-pour.png","555-pour-after.png","555-after-power.png","555-after-desig.png","555-after-prog.png","555-before-gndfix.png","555-u1c1-zoom.png"]
for n in names:
    im = Image.open(os.path.join(pub,"images",n)).convert("RGB")
    w,h = im.size
    # 裁掉顶部/左侧标尺底色：按内容探测左上角灰色条宽度
    pix = im.load()
    # 行：找第一行不含灰白标尺的 y
    top = 0
    for y in range(0, 60):
        row = [pix[x,y] for x in range(60, 400, 10)]
        if all((r+g+b) < 150 for r,g,b in row):
            top = y; break
    left = 0
    for x in range(0, 80):
        col = [pix[x,y] for y in range(60, 400, 10)]
        if all((r+g+b) < 150 for r,g,b in col):
            left = x; break
    out = os.path.join(pub,"images", n.replace("555-","s555-"))
    im.crop((left, top, w, h)).save(out)
    print(n, (w,h), "ruler->", left, top, "->", Image.open(out).size)
