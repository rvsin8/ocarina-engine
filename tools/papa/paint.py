"""python3 paint.py <folder of png> <out folder> [id ...]"""
import os, subprocess, sys
from PIL import Image
src, out, only = sys.argv[1], sys.argv[2], sys.argv[3:]; exe = '/tmp/papa-paint'
subprocess.run(['gcc', '-O3', '-march=native', '-ffast-math', '-o', exe, os.path.join(os.path.dirname(__file__), 'paint.c'), '-lm'], check=True)
for f in sorted(os.listdir(src)):
    k = f[:-4]
    if not f.endswith('.png') or (only and k not in only): continue
    im = Image.open(os.path.join(src, f)).convert('RGB').resize((900, 600), Image.LANCZOS)
    dark = sum(im.convert('L').resize((30, 20)).get_flattened_data()) / 600  # a night scene is lifted a little, as anyone painting it would
    if dark < 62: g = max(.62, dark / 62) ** .8; im = im.point([round(255 * (i / 255) ** g) for i in range(256)] * 3)
    r = subprocess.run([exe, '900', '600', '5'], input=im.tobytes(), capture_output=True, check=True).stdout
    Image.frombytes('RGB', (900, 600), r).resize((600, 400), Image.LANCZOS).save(os.path.join(out, k + '.webp'), quality=82, method=6)
