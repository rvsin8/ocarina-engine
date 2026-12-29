"""People of PAPA - The Last Light of Karwal. Invented characters: nobody here is modelled on a photograph.
Same sculptor and skeleton as cast.py, finished by fine.py. The original cast's files are never written here. `python karwal_cast.py [id ...]` rebuilds, then `node tools/pack-models.mjs`."""
import sys, os, subprocess
from concurrent.futures import ThreadPoolExecutor
from cast import *
from fine import Fine
JUTTI = dict(kind='dress', col='#7a3f22'); CHAPPAL = dict(kind='sandal', col='#5a3a26'); SCHOOL = dict(kind='sneaker', col='#1d1c20', acc='#1d1c20', sole='#e8e4da')
def kurta(c, **k): return dict(KURTA, c=c, po=dict(dict(placket=1, btn='#d8cdb4', prange=(1.0, 1.44)), **k.pop('po', {})), **k)
def pyjama(c, e=.034): return dict(c=c, ease=e, taper=.016)
def shawl(c, c2): return dict(c=c, pat='embroid', ease=.050, sr=.050, hem=.70, sleeve=.74, cuff=-.01, open=([.6, .95, 1.25, 1.5], [.075, .05, .03, .055]), rough=1., fold=1.8, po=dict(c2=c2, amt=.35, edge=.9))
def cardigan(c): return dict(c=c, pat='heather', ease=.030, sr=.028, hem=.80, open=([.7, .95, 1.05, 1.44, 1.5], [.045, .012, .004, .062, .07]), rough=.98)
def sweater(c, **k): return dict(dict(c=c, pat='heather', ease=.026, sr=.026, hem=.86, collar='crew', rough=1., bump=lambda P: -.0018*fbm(P, 95, 2)), **k)
WOMAN = dict(fem=True, brow=.85, lash=.8)
CAST2 = {
 # --- Papa through the years (the elder is cast.py's orange-turban-elder)
 'papa-boy': dict(H=1.30, girth=.80, sw=.155, head=1.08, young=.75, legr=.95, skin='#a8714e', hair='#17110f', headgear='turban_round', gearcol='#22407a', undercol='#22407a', brow=.95, eye=1.10, lidopen=1.10, jaw=.86, nw=.86, nl=-.003, cheek=.6, smile=.6, lash=.5, top=dict(c='#8fb2d6', ease=.018, sr=.026, hem=.84, collar='shirt', gap=.16, neck='v', vy=1.41, sleeve=.62, po=dict(placket=1)), bottom=dict(c='#8a7a58', ease=.026, taper=.010), shoes=SCHOOL),
 'papa-young': dict(H=1.76, girth=.98, sw=.198, skin='#a36c4a', hair='#120e0d', headgear='turban_soft', gearcol='#a5282c', beard='short', brow=1.35, nw=1.1, smile=.4, top=kurta('#ddd0b4'), bottom=pyjama('#d8ccb2'), shoes=JUTTI),
 'papa-cab': dict(H=1.75, girth=1.05, belly=.18, skin='#9e694a', hair='#171210', headgear='turban_soft', gearcol='#23325c', beard='full', brow=1.45, age=.35, nw=1.15, smile=.2, top=dict(c='#c8c2b2', pat='plaid', ease=.016, hem=.88, collar='shirt', gap=.22, neck='v', vy=1.40, po=dict(c2='#6e7f8e', placket=1)), jacket=dict(c='#5b3a26', ease=.040, sr=.038, hem=.82, collar='shirt', gap=.50, collarcol='#4a2f1f', open=([.8, .95, 1.3, 1.5], [.012, .006, .012, .055]), rough=.55, fold=1.4), bottom=dict(c='#3a4152', pat='denim', ease=.018), shoes=dict(kind='dress', col='#2a1d15')),
 # --- family
 'sis-girl': dict(WOMAN, H=1.46, girth=.86, sw=.150, head=1.05, young=.45, skin='#ab7551', hair='#15100e', hairstyle='tied', eye=1.08, lidopen=1.08, jaw=.90, smile=.6, top=dict(c='#c8452f', pat='embroid', ease=.018, sr=.024, hem=.52, slit=.74, collar='crew', po=dict(c2='#e8b23c', amt=.35, edge=.9)), jacket=cardigan('#2f5b52'), bottom=dict(c='#e6b13e', ease=.040, taper=.024), shoes=CHAPPAL),
 'sis-elder': dict(WOMAN, H=1.55, girth=1.12, belly=.4, skin='#9b6a4b', hair='#b9b3aa', hairstyle='none', headgear='scarf', gearcol='#e9e4d8', brow=.85, age=.95, lidopen=.86, bust=.6, smile=.5, top=dict(c='#d9cdb8', pat='embroid', ease=.022, sr=.024, hem=.46, slit=.72, po=dict(c2='#a9895f', amt=.4, edge=.4)), jacket=shawl('#7c3a30', '#d9a24a'), bottom=dict(c='#d9cdb8', ease=.040, taper=.024), shoes=CHAPPAL),
 'son': dict(H=1.80, girth=1.06, sw=.202, belly=.12, skin='#b07856', hair='#15100e', hairstyle='shaved', beard='full', jaw=1.05, nw=1.08, brow=1.25, smile=.3, top=sweater('#d8cdb9', collar='turtle', collarcol='#d8cdb9'), jacket=dict(c='#2f4a3c', ease=.046, sr=.044, puff=.010, hem=.84, collar='shirt', gap=.55, collarcol='#24392e', open=([.8, .95, 1.3, 1.5], [.012, .004, .010, .055]), rough=.7, fold=1.5), bottom=dict(c='#2c3240', pat='denim', ease=.016), shoes=dict(kind='sneaker', col='#3b3a3c', acc='#d8d2c4')),
 'bebe': dict(WOMAN, H=1.58, girth=1.02, skin='#a06d4c', hair='#1d1613', hairstyle='none', headgear='scarf', gearcol='#e8c069', brow=.9, age=.5, bust=.6, smile=.35, top=dict(c='#3f7f78', pat='embroid', ease=.022, sr=.024, hem=.46, slit=.72, po=dict(c2='#e6c274', amt=.3, edge=.6)), bottom=dict(c='#e8dcc0', ease=.040, taper=.024), shoes=CHAPPAL),
 'bapu': dict(H=1.77, girth=1.04, belly=.15, skin='#8e5f42', hair='#4a423c', headgear='turban_soft', gearcol='#eae3d2', beard='elder', beardcol='#6e655c', brow=1.35, age=.7, lidopen=.88, nw=1.15, smile=.15, top=kurta('#d8ccb0'), jacket=shawl('#8b6a45', '#5a3d26'), bottom=pyjama('#e9e2d0'), shoes=JUTTI),
 # --- children who come for Lohri
 'kid-red': dict(WOMAN, H=1.18, girth=.82, sw=.148, head=1.10, young=.8, legr=.93, skin='#b57f5b', hair='#17110f', hairstyle='tied', brow=.7, eye=1.14, lidopen=1.12, jaw=.84, nw=.8, nl=-.004, cheek=.8, smile=.9, top=sweater('#c22f33'), bottom=dict(c='#2f3f66', ease=.026), shoes=SCHOOL),
 'kid-patka': dict(H=1.24, girth=.84, sw=.152, head=1.09, young=.8, legr=.94, skin='#a26e4c', hair='#17110f', headgear='turban_round', gearcol='#e2902c', undercol='#e2902c', brow=.85, eye=1.12, lidopen=1.10, jaw=.86, nw=.85, nl=-.003, cheek=.7, smile=.8, top=sweater('#2c6b8f'), bottom=dict(c='#5a4a38', ease=.026), shoes=SCHOOL),
 'kid-shawl': dict(WOMAN, H=1.02, girth=.84, sw=.146, head=1.14, young=.95, legr=.90, skin='#bd8862', hair='#1a1310', hairstyle='short', brow=.65, eye=1.16, lidopen=1.12, jaw=.84, nw=.78, nl=-.004, cheek=.9, smile=.7, top=sweater('#e0a63a'), jacket=cardigan('#8a3f63'), bottom=dict(c='#6d4a72', ease=.028), shoes=SCHOOL),
 # --- the village
 'farmer': dict(H=1.74, girth=1.0, skin='#85563a', hair='#2a221e', headgear='turban_soft', gearcol='#c9b98f', beard='full', brow=1.3, age=.55, nw=1.12, smile=.4, top=kurta('#a9a184', sleeve=.9), jacket=shawl('#5f6a52', '#c9b98f'), bottom=pyjama('#cfc6ae'), shoes=JUTTI),
 'shopkeeper': dict(H=1.70, girth=1.18, belly=.75, skin='#a5704e', hair='#3a322d', headgear='turban_soft', gearcol='#d8a6b4', beard='full', brow=1.1, age=.4, nw=1.1, smile=.9, glasses='thin', top=dict(c='#efe9dc', ease=.014, hem=.90, collar='shirt', gap=.18, po=dict(placket=1)), jacket=dict(cardigan('#6b3b4a'), sleeve=-1), bottom=dict(c='#5c5348', ease=.024), shoes=BROWND),
 'granthi': dict(H=1.76, girth=1.04, skin='#9b6a4a', hair='#d8d4cc', headgear='turban_round', gearcol='#1f2f63', undercol='#e8a033', beard='long', beardcol='#dedad2', brow=1.2, age=.9, smile=.5, top=kurta('#f4f1e8'), jacket=shawl('#efe9da', '#c9b98f'), bottom=pyjama('#f4f1e8'), shoes=JUTTI),
 'aunty': dict(WOMAN, H=1.60, girth=1.16, belly=.5, skin='#a87250', hair='#221915', hairstyle='none', headgear='scarf', gearcol='#d9602b', age=.45, bust=.9, smile=.9, ears='gold', top=dict(c='#e7a13a', pat='embroid', ease=.022, sr=.024, hem=.48, slit=.72, po=dict(c2='#b8322c', amt=.5, edge=.9)), jacket=cardigan('#4b3a63'), bottom=dict(c='#b8322c', ease=.040, taper=.024), shoes=CHAPPAL),
 'masterji': dict(H=1.73, girth=.96, skin='#99684a', hair='#5d554e', headgear='turban_soft', gearcol='#6d7a86', beard='short', beardcol='#7a7168', glasses='round', brow=1.2, age=.6, smile=.15, top=dict(c='#efece2', ease=.010, hem=.92, collar='shirt', gap=.12, po=dict(placket=1)), jacket=dict(SUIT, c='#5a4b38', rough=.95), bottom=dict(c='#6f675a', ease=.018), shoes=BROWND),
 'pehlwan': dict(H=1.78, girth=1.24, sw=.216, belly=.12, skin='#93603f', hair='#15100e', headgear='turban_round', gearcol='#d8632a', undercol='#d8632a', beard='short', brow=1.3, jaw=1.08, nw=1.12, smile=.6, top=dict(c='#efe6d2', ease=.004, sleeve=-1, sr=.004, hem=.90, neck='v', vy=1.30, fold=.3), bottom=dict(c='#b8322c', ease=.012, taper=.004, end=.42), shoes=dict(kind='none')),
 'rival': dict(H=1.84, girth=1.30, sw=.222, belly=.25, skin='#7d4f34', hair='#100c0b', hairstyle='buzz', beard='moustache', brow=1.4, jaw=1.10, nw=1.18, smile=.05, top=dict(c='#2f3f66', ease=.004, sleeve=-1, sr=.004, hem=.90, neck='v', vy=1.30, fold=.3), bottom=dict(c='#2f3f66', ease=.012, taper=.004, end=.42), shoes=dict(kind='none')),
 'challenger': dict(H=1.74, girth=1.16, sw=.206, belly=.06, skin='#a87350', hair='#17110f', hairstyle='buzz', beard='moustache', brow=1.05, jaw=.98, nw=1.02, smile=.75, top=dict(c='#d9b64c', ease=.004, sleeve=-1, sr=.004, hem=.90, neck='v', vy=1.30, fold=.3), bottom=dict(c='#2f6b4f', ease=.012, taper=.004, end=.42), shoes=dict(kind='none')),
}
# Papa in Karwal: the elder of cast.py, measured the same so his dastar, beard and shawl sit as they did. The Cove keeps its own copy.
CAST2['papa-elder'] = CAST['orange-turban-elder']
# Who wears a wound dastar in the game (CLOTH in packages/papa-art/karwal.js), and whose hair is plaited.
WOUND = {'papa-elder', 'papa-boy', 'papa-young', 'papa-cab', 'kid-patka', 'bapu', 'farmer', 'shopkeeper', 'granthi', 'masterji', 'pehlwan'}; BRAID = {'sis-girl': '#c8452f', 'kid-red': '#e6b13e'}
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); ids = sys.argv[1:] or list(CAST2)
    if len(ids) > 1:
        def one(i): r = subprocess.run([sys.executable, os.path.abspath(__file__), i], capture_output=True, text=True); print(('ok ' if not r.returncode else 'FAILED ')+i+' '+(r.stderr[-400:] if r.returncode else ''), flush=True)
        with ThreadPoolExecutor(2) as ex: list(ex.map(one, ids))
    else: Fine(wound=ids[0] in WOUND, braid=BRAID.get(ids[0]), **CAST2[ids[0]]).save(f'{OUT}/{ids[0]}.glb')
