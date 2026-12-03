from PIL import Image, ImageDraw
S = 1024
im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
d = ImageDraw.Draw(im)
d.rounded_rectangle((24, 24, S - 24, S - 24), radius=230, fill=(242, 100, 34, 255))
W = (255, 255, 255, 255)
ox = -48
R, r = 172, 88
cy = 600
d.rectangle((250 + ox, 230, 250 + ox + 84, cy + R), fill=W)
cx_b = 440 + ox
d.ellipse((cx_b - R, cy - R, cx_b + R, cy + R), fill=W)
d.ellipse((cx_b - r, cy - r, cx_b + r, cy + r), fill=(242, 100, 34, 255))
cx_q = 700 + ox
d.ellipse((cx_q - R, cy - R, cx_q + R, cy + R), fill=W)
d.ellipse((cx_q - r, cy - r, cx_q + r, cy + r), fill=(242, 100, 34, 255))
d.rectangle((cx_q + R - 84, 430, cx_q + R, 860), fill=W)
im512 = im.resize((512, 512), Image.LANCZOS)
im512.save('icon.png')
im.resize((256, 256), Image.LANCZOS).save('icon.ico', sizes=[(256, 256), (128, 128), (64, 64), (48, 48), (32, 32), (16, 16)])
