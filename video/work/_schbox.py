from PIL import Image, ImageDraw
im = Image.open(r"D:\LCEDA\ai-eda-revise-agent\video\public\images\555-schematic.png").convert("RGBA")
bg = Image.new("RGBA", im.size, (8,10,16,255)); bg.alpha_composite(im)
d = ImageDraw.Draw(bg)
boxes = {
 "usb": (208,296,668,582),
 "chg": (710,160,1296,630),
 "stat": (1336,190,1856,564),
 "bat": (344,848,760,976),
 "timer": (1066,648,1916,1190),
 "out": (1926,818,2442,970),
}
for k,(x1,y1,x2,y2) in boxes.items():
    d.rectangle([x1,y1,x2,y2], outline=(0,160,255,255), width=6)
    d.text((x1+8,y1+6), k, fill=(255,255,0,255))
bg.convert("RGB").resize((1300, 709)).save(r"D:\LCEDA\ai-eda-revise-agent\video\work\ref\sch-boxes.jpg", quality=88)
