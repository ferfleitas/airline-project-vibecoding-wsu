from PIL import Image, ImageDraw

BACKGROUND = "#f9f5fa"  # any color you like
FIGURE = "#8a2e99"
SIZE = 1024  # Slack serves copies up to 1024 px

img = Image.new("RGB", (SIZE, SIZE), BACKGROUND)
draw = ImageDraw.Draw(img)
head = SIZE * 0.17
cx = SIZE / 2
draw.ellipse([cx - head, SIZE * 0.18, cx + head, SIZE * 0.18 + 2 * head], fill=FIGURE)
draw.pieslice([SIZE * 0.12, SIZE * 0.62, SIZE * 0.88, SIZE * 1.38], 180, 360, fill=FIGURE)
img.save("avatar.png")
print("saved avatar.png", img.size)