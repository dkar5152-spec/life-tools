"""
OG 공유 카드(1200x630) 생성 스크립트.
사용: python3 scripts/make_og.py
필요: Pillow, Noto Sans CJK KR
"""
from PIL import Image, ImageDraw, ImageFont
import os

W, H = 1200, 630
FONT = "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.otf"
if not os.path.exists(FONT):
    raise SystemExit("Noto Sans CJK KR 폰트를 찾을 수 없습니다.")


def font(size):
    return ImageFont.truetype(FONT, size)


# 배경: 딥 인디고 → 바이올렛 그라데이션
img = Image.new("RGB", (W, H), "#0b1020")
d = ImageDraw.Draw(img)
top = (14, 18, 48)
bottom = (58, 28, 104)
for y in range(H):
    t = y / H
    r = int(top[0] + (bottom[0] - top[0]) * t)
    g = int(top[1] + (bottom[1] - top[1]) * t)
    b = int(top[2] + (bottom[2] - top[2]) * t)
    d.line([(0, y), (W, y)], fill=(r, g, b))

# 은은한 원형 장식
for cx, cy, rad, color in [(1020, 110, 270, (129, 140, 248, 30)), (150, 600, 230, (250, 204, 21, 16))]:
    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    od = ImageDraw.Draw(overlay)
    od.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], fill=color)
    img = Image.alpha_composite(img.convert("RGBA"), overlay).convert("RGB")
d = ImageDraw.Draw(img)

# 상단 라벨
label_font = font(26)
d.rounded_rectangle([80, 70, 372, 120], radius=25, fill=(30, 34, 84), outline=(129, 140, 248))
d.text((100, 80), "2026 무료 생활 도구", font=label_font, fill=(199, 210, 254))

# 메인 타이틀
title_font = font(72)
d.text((80, 158), "생활 계산기 5종", font=title_font, fill=(255, 255, 255))
d.text((80, 246), "한 페이지에서 바로", font=title_font, fill=(165, 180, 252))

# 서브 카피
sub_font = font(30)
d.text((80, 358), "실수령액·주휴수당 · 100g당 단가 비교 · 글자수·바이트", font=sub_font, fill=(214, 220, 245))
d.text((80, 402), "만 나이·D-Day · 점심 메뉴·사다리 뽑기", font=sub_font, fill=(214, 220, 245))

# 하단 칩 (이모지는 폰트에 없어 점으로 대체)
chips = ["월급·수당", "단가 비교", "글자수", "만 나이", "랜덤 뽑기"]
chip_font = font(25)
x = 80
for i, c in enumerate(chips):
    w = d.textlength(c, font=chip_font)
    d.rounded_rectangle([x, 470, x + w + 54, 528], radius=29, fill=(32, 32, 88), outline=(120, 126, 200))
    dot_colors = [(165, 180, 252), (94, 234, 212), (253, 204, 112), (196, 181, 253), (248, 168, 168)]
    d.ellipse([x + 16, 492, x + 28, 504], fill=dot_colors[i % len(dot_colors)])
    d.text((x + 36, 481), c, font=chip_font, fill=(235, 238, 255))
    x += w + 70

# 도메인
url_font = font(25)
d.text((80, 564), "dkar5152-spec.github.io/life-tools", font=url_font, fill=(150, 158, 195))

os.makedirs("assets", exist_ok=True)
out = "assets/og-image.png"
img.save(out, "PNG", optimize=True)
print("saved", out, img.size)
