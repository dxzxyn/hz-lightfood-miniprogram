from PIL import Image, ImageDraw, ImageFont
import os

W, H = 500, 400
img = Image.new('RGB', (W, H))
draw = ImageDraw.Draw(img)

# 绿色渐变背景
for y in range(H):
    r = int(232 + (165 - 232) * y / H)
    g = int(245 + (213 - 245) * y / H)
    b = int(233 + (167 - 233) * y / H)
    draw.line([(0, y), (W, y)], fill=(r, g, b))

# 装饰圆
draw.ellipse([320, -60, 520, 140], fill=(76, 175, 80))
draw.ellipse([-80, 240, 120, 440], fill=(129, 199, 132))

# 加载中文字体
try:
    font_big = ImageFont.truetype('C:/Windows/Fonts/msyh.ttc', 48)
    font_small = ImageFont.truetype('C:/Windows/Fonts/msyh.ttc', 22)
except Exception:
    font_big = ImageFont.load_default()
    font_small = ImageFont.load_default()

# 标题居中
title = '惠州轻食探店'
bbox = draw.textbbox((0, 0), title, font=font_big)
tw = bbox[2] - bbox[0]
th = bbox[3] - bbox[1]
draw.text(((W - tw) / 2, (H - th) / 2 - 30), title, fill=(27, 94, 32), font=font_big)

# 副标题
sub = '发现身边健康好味道'
bbox2 = draw.textbbox((0, 0), sub, font=font_small)
tw2 = bbox2[2] - bbox2[0]
draw.text(((W - tw2) / 2, (H - th) / 2 + 40), sub, fill=(46, 125, 50), font=font_small)

# 简单的叶子装饰
leaf_color = (76, 175, 80)
draw.ellipse([60, 60, 90, 90], fill=leaf_color)
draw.polygon([(75, 90), (55, 130), (95, 130)], fill=leaf_color)

out_path = r'd:\Trae CN\trdir\mini-app\src\static\share-logo.png'
img.save(out_path, 'PNG')
print('saved', out_path, os.path.getsize(out_path))
