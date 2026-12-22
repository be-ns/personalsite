# A contact sheet: python contact.py out.jpg columns size file.exr ... grades each render and lays them side by side.
import sys
from PIL import Image
import numpy as np
from grade import load, grade
out, cols, size, *files = sys.argv[1:]
cols, size = int(cols), int(size)
ims = []
for f in files:
    f, _, e = f.partition(':')
    a = (grade(load(f), exposure=float(e or 0)) * 255 + .5).astype(np.uint8)
    im = Image.fromarray(a); im.thumbnail((size, size), Image.LANCZOS); ims.append(im)
rows = -(-len(ims) // cols)
W, H = max(i.width for i in ims), max(i.height for i in ims)
s = Image.new('RGB', (cols * W + (cols - 1) * 6, rows * H + (rows - 1) * 6), (90, 90, 90))
for k, im in enumerate(ims): s.paste(im, ((k % cols) * (W + 6), (k // cols) * (H + 6)))
s.save(out, quality=88); print(out, s.size)
