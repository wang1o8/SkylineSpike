"""Build the 26 companions to hand-drawn Akira. Run with Python 3, no packages."""
from pathlib import Path
from xml.etree import ElementTree

OUT = Path(__file__).resolve().parents[1] / "public/assets/lineless-hair"
# ID, shade, midtone, light, gloss, silhouette, fringe, accessory.
STYLES = """
haru 773f34 bd6f4c edac78 ffe0b3 bob part bar
mei 263c24 548536 9dc749 e6f78c pixie spike -
aoi 0c3439 145754 329783 95e6bc high split visor
celeste a45d30 e5a54f ffda80 fff9cc long part star
hana 742d29 c75039 f28453 ffcda6 flip split band
fuyumi 525c90 9ca6cf d4dbf6 ffffff straight part ice
hinata 913811 e6731e ffab39 ffe79a buns split redbow
kaede 702027 b23121 f26638 ffbe83 waves part -
kairi 12334c 116878 29b9be 93fff1 shag sweep cyan
kaya 13152c 292844 494772 9998c4 bun part cap
kuroe 130f30 272055 564393 bca8ff knot blunt spark
mio 1b234b 3b5188 758ede c7e1ff pony part specs
nana 82422a c37a38 efb368 ffe6a7 half split ribbon
reika 1c263f 354463 6c85ac c0dcf4 high part -
renka 431323 891935 c93841 ff957f pixie sweep -
rin 190e29 382142 673d6a c19bcb straight blunt pins
sena 842b53 d76081 ff98ab ffdaca buns split bluebow
shiori 384b8c 7892df b5d6ff fffaff curls part azure
sora 46112a 832437 c55152 ffada2 twins sweep gold
toma 10262c 204840 427861 9ebc91 shag split green
tsubaki 312544 58426e 997eb1 e0bcea braid blunt -
valkyrie 140d42 31236f 6451bd c0b4ff pony blunt yellow
yuki 17243e 384868 728ab1 c3d9fc plait part star
nishikawa 97431b e0891e ffc33c fff6be wild spike -
nc_nhan 140f19 241b26 51343b b66c58 crop crop mask
cn_nghiem 120f1d 291c32 59304a c5769d shag split cat
"""


def path(color, d):
    return f'<path fill="{color}" d="{d}"/>'


def strand(color, d, w=.3):
    return f'<path fill="none" stroke="{color}" stroke-width="{w}" d="{d}"/>'


def at(transform, body):
    return f'<g transform="{transform}">{body}</g>'


def build(row):
    name, dark, base, light, gloss, shape, fringe, deco = row.split()
    d, b, l, h = ['#' + c for c in (dark, base, light, gloss)]
    defs = f"""<defs>
  <radialGradient id="dome" cx=".42" cy=".24" r=".66">
    <stop stop-color="{l}"/><stop offset=".53" stop-color="{b}"/><stop offset="1" stop-color="{d}"/>
  </radialGradient>
  <linearGradient id="lock" x1="0" y1=".4" x2=".98" y2=".6">
    <stop stop-color="{l}"/><stop offset=".22" stop-color="{b}"/><stop offset=".6" stop-color="{d}"/><stop offset="1" stop-color="{b}"/>
  </linearGradient>
</defs>"""
    dome, lock = 'url(#dome)', 'url(#lock)'
    short = shape in ('crop', 'pixie', 'shag', 'wild')
    # Contour starts at nape, crosses the crown, then runs back along the fringe.
    arc = 'M-6 8C-15-3-9-13-1-13Q9-13 9-2'
    if short:
        arc = 'M-5 7L-9 5L-8 3L-12 4L-10 0L-13 0Q-12-4-9-6L-12-6L-7-9L-9-11L-3-11Q0-14 4-12L3-11Q9-11 9-2'
    bangs = {
        'blunt':'L9 0L7-1L6-4L6-1L3-1L2-3L2-1L0-1L-1-5Q0 4-1 11Q-4 6-4 0L-5 7Z',
        'part':'Q7-2 5-7Q5-2 0 1L1-3Q-3 2-2 10Q-5 7-4 1Z',
        'split':'L11 1Q7 0 4-5Q4-2 5 1Q1 0 0-5Q0 1-3 5L-3 0L-5 6Z',
        'spike':'L12 0L8-1L8 2L4-3L4 1L1-2L0 1L-2-3L-3 4L-5 0Z',
        'sweep':'L10 0L7-4Q4 0-1 1L1-1L-2 0L-3 4L-4 1Z',
        'crop':'L7-4L7-3L4-5L5-3L0-5L-1-1L-3-2L-5 1Z',
    }
    front = path(dome, arc + bangs[fringe])
    rear = path(dome, arc + 'Q10 10 1 11L-2 10L-5 13Z')
    shine = path(l,'M-10-4Q-7-11 2-10L0-9L4-8L-1-8L-2-6L-2-8L-6-6L-5-8Z')
    shine += path(h,'M-8-7Q-6-10-2-10L-6-8L-5-9ZM-2-9L0-9L-1-8ZM1-10Q6-10 8-5Q5-9 1-10')
    shine += strand(l,'M-11 0Q-11-12 1-13Q9-12 10-4')
    front += shine
    rear += shine + path(b,'M-7-5Q-6 3-8 7Q-4 3-7-5M4-6Q7 0 4 9Q9 5 4-6')
    if fringe == 'part':
        front += path(lock,'M4-10Q-3-9-5 2Q0-1 2-6L1-2Q5-5 4-10')
        front += strand(h,'M3-9Q-1-8-4 0M4-9Q6-3 9-2')
    elif fringe == 'blunt':
        front += path(b,'M1-11Q-1-6 0 2L-1 7Q-3-7 1-11')
        front += strand(l,'M3-10L4-2M-1-9Q-2-4-2 4')
    elif fringe == 'split':
        front += path(lock,'M-2-11Q4-12 7-1L4-4L5 2Q0-1-2-11')
        front += strand(l,'M-1-9Q1-3 4 0M3-10Q8-7 10-2')
    elif fringe == 'sweep':
        front += path(lock,'M7-9Q3-9-4 1L0-2L-1 0Q6-2 7-9')
        front += strand(l,'M6-8Q3-4-2-2M5-8Q-2-7-4 0')
    back, extra, acc = '', '', ''
    if short:
        if shape != 'crop':
            extra = path(dome,'M-8-5L-16-8L-9-10L-13-14L-5-12L-7-16L0-12L3-16L3-12L9-13L6-9L2-8L-4-10Z')
            extra += path(l,'M-15-8L-8-10L-6-9L-10-9M-6-15L-2-13L-2-12M4-12L8-13L5-11')
            extra += strand(h,'M-7-12L-11-14M-4-12L-6-15M1-13L3-16')
            if shape == 'wild':
                extra += path(lock,'M-6-8L-18-11L-12-7L-17-6L-12-4L-15-1L-8-3Z')
                extra += path(h,'M-16-10L-10-7L-11-9M-12-5L-16-6L-10-6')
            elif shape == 'shag':
                extra = at('translate(0 -2) scale(.85 .8)',extra)
                back += path(lock,'M-9-3Q-10 8-15 9L-10 8L-12 12L-7 9L-8 13L-3 7L0 11L1 0Z')
            elif name == 'renka':
                extra = at('scale(.81 .84)',extra)
        else:
            front = at('translate(0 -1) scale(.89 .87)',front)
    else:
        back += path(lock,'M-10-4Q-13 7-6 10L-3 7L1 6L6-6Z')
        front += path(lock,'M-6-8Q-9 4-4 12L-4 6Q-3 9-1 10Q-5 4-3-7Z')
        front += strand(l,'M-6-4Q-7 6-4 10')
    if shape in ('bob','half','flip','waves'):
        back += path(lock,'M-9-6Q-12 4-15 9Q-10 14-6 13L-7 11L-3 14L-2 8L4 13Q10 11 10 7L7-5Z')
        back += path(l,'M-10-2Q-12 7-14 9Q-10 8-10-2M-8 4Q-9 11-6 12Q-8 9-8 4')
        front += strand(b,'M-9-6Q-14 6-16 8M-2-4Q-4 6 0 11',.43)
        if shape == 'flip':
            back += path(dome,'M-9-6Q-14 4-19 1Q-16 6-11 5L-17 7Q-11 10-6 5Z')
            extra += strand(b,'M4-11Q-7-22-13-10M1-12Q-10-17-17-8',.44)
    bun = path(dome,'M-6 1C-8-8 6-9 6 0C7 7-5 9-6 1Z')
    bun += strand(l,'M-6 1Q-2-7 5-3M-5 4Q-5-1 4-2M-3 6Q-1-2 6 1',.65)
    bun += strand(h,'M-6-2Q-1-9 4-4M-3-4L-4-2')
    if shape in ('bun','knot','half','buns'):
        back += at('translate(-10 -10)',bun)
        if shape=='buns':
            back += at('translate(4 -10) scale(.8)',bun)
    if shape in ('long','straight','knot','high','pony'):
        length = dict(long=1, straight=1, knot=.96, high=.83, pony=.72)[shape]
        if name in ('mio','aoi'):
            length = .56
        flow = path(lock,'M-9-7C-30-6-8 24-20 48Q-21 61-14 67Q-18 57-12 47Q-15 61-8 72Q-12 62-3 52Q-3 61 2 64Q-1 58 5 44Q12 24 4-5Z')
        flow += path(b,'M-13-2Q-10 17-16 46Q-6 21-13-2M-6 19Q-6 39-15 58Q-4 43-6 19')
        flow += path(l,'M-15 9Q-13 29-19 47Q-12 30-15 9M-13 55Q-14 64-9 68Q-12 61-13 55')
        flow += strand(l,'M-9-6C-24 6-8 24-21 45Q-25 56-18 62M-12 29Q-9 58-3 69M1 6Q8 24-4 51',.4)
        if shape in ('high','pony','knot'):
            flow = at('translate(-6 -9) scale(.71 1)',flow)
            back += at('translate(-10 -8) scale(.79)',bun)
        skew = -19 if shape=='straight' else -23
        back += at(f'skewX({skew}) scale(1 {length})',flow)
    if shape in ('twins','waves','curls','pony','high'):
        wave = path(lock,'M0 0C-17-3-3 15-15 19Q-23 24-17 32Q-18 25-10 24C6 21-6 9 0 0')
        wave += path(l,'M-6 1Q-7 16-12 19Q-5 17-6 1M-17 27Q-16 21-10 21L-15 24Z')
        wave += strand(b,'M-4 1C-16 4-4 15-19 21Q-25 25-21 32',.5)
        curls = wave + at('translate(-10 19) scale(.9)',wave)
        if shape == 'twins':
            back += at('translate(-8 -11) skewX(-8)',curls)
            back += at('translate(-3 -10) scale(.74 .86)',curls)
            back += at('translate(-12 -9)',bun)
        elif shape == 'curls':
            for x,y in [(-6,-6),(2,1),(6,-5)]:
                back += at(f'translate({x} {y}) skewX(-10) scale(1 1.35)',curls)
        elif shape == 'waves':
            for x in (-7,0,9):
                back += at(f'translate({x} -4) scale(.64 .83)',wave)
            front += at('translate(-3 -5) scale(.44 .65)',wave)
        else:
            back += at('translate(-10 -8) skewX(-10)',wave)
    if shape in ('braid','plait'):
        for i in reversed(range(11 if shape == 'braid' else 9)):
            x = -9-i*2.3+(-1)**i*1.3
            y = 5+i*5
            link = path(dome,'M-4-6Q6-5 3 6Q-7 4-4-6')
            link += strand(l,'M-3-4Q2-3 3 4M-2-5Q2-4 3 0',.56)
            link += path(h,'M-3-3L0-2L-2-2Z')
            back += at(f'translate({x} {y}) scale({(-1)**i} 1)',link)

    if deco in ('bar','pins'):
        acc += at('translate(-4 -3) rotate(-28)',path('#75d9d9' if deco=='bar' else '#ffd988','M-3-1H2V0H-3Z'))
        if deco=='pins':
            acc += strand('#ffe199','M-7 0L-2-2.5',.65)
    if deco in ('star','ice','spark'):
        color = dict(star='#ffca60',ice='#5caaff',spark='#bba5ff')[deco]
        acc += at('translate(-6 -5) rotate(-18)',path(color,'M0-4L1-1L4-1L2 1L2 4L0 2L-3 4L-2 1L-4-1L-1-1Z')+path('#fffde1','M0-3L.5-.5L3 0L.6.5L0 3L-.5.4L-3 0L-.5-.5Z'))
    if deco in ('band','cyan','green','visor','cap'):
        color = dict(band='#fff5e7', cyan='#51dada',green='#70bd55',visor='#e49c32',cap='#8e303b')[deco]
        extra += path(color,'M-10-6Q-2-12 9-7L10-4Q1-8-10-3Z')
        extra += strand('#ffffff','M-7-6Q1-9 8-6',.45)
        if deco in ('visor','cap'):
            extra += path(color,'M1-6Q13-8 16-2Q11-4 2-3Z')
            extra += path(d,'M4-4Q13-5 16-2Q9-3 4-4')
    if deco in ('redbow','ribbon','bluebow','azure','gold','yellow'):
        color,gleam = dict(redbow=('b62519','ff7852'),ribbon=('cb4430','ff9569'),bluebow=('2980cd','85edff'),azure=('2a4cb7','8cc8ff'),gold=('e6ac48','fff5b6'),yellow=('ffac18','fff691'))[deco]
        bow = path('#'+color,'M0 0Q-10-8-8-2L-7 2L-1 1Q-9 4-9 11L-6 8L-5 10L0 2L4 11L5 8L8 10L2 1L7 0Q9-9 5-5Z')
        bow += path('#'+gleam,'M-7-3L-2 0L-7-1ZM2 0L6-5L5-1ZM0 1L-7 8L-4 3ZM1 2L6 8L4 4Z')
        bow += path('#'+gleam,'M-1-1H1V2H-1Z')
        acc += at('translate(-9 -8) rotate(-28) scale(.82)',bow)
    if deco in ('mask','cat'):
        acc += path('#f6ecf4','M-3 2L8 1L7 8L4 10L-2 8Z')
        acc += path('#cdbfcc','M-3 2L4 8L7 8L4 10L-2 8ZM0 4L7 3L4 4ZM1 6L7 5L4 6Z')
        acc += strand('#ebe1ed','M-5 1L-2 7M-5 1L1 2',.62)
        if deco == 'cat':
            ear = path(d,'M-5 1L-2-10Q3-7 5 1Z')+path('#fa8db4','M-3 0L-2-7L2-1Z')
            extra += at('translate(-6 -10)',ear)+at('translate(4 -11) scale(-.7 .76)',ear)
    if deco=='specs':
        acc += strand('#17203a','M-4 0L3 1L9 0L8 3Q4 5 3 1',.76)
        acc += strand('#b4edff','M5 2L7 1',.53)
    bounds = '-24 -24 48 64' if short or shape in ('bob','half','flip','bun','buns','waves') else '-48 -24 96 104'
    groups = [('back-hair',back),('front-hair',front+extra),('accessory',acc),('back-turn',rear+extra)]
    body = ''.join(f'<g id="{key}">{value}</g>' for key,value in groups)
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{bounds}">{defs}{body}</svg>'
    root = ElementTree.fromstring(svg)
    ElementTree.register_namespace('', 'http://www.w3.org/2000/svg')
    ElementTree.indent(root)
    text = ElementTree.tostring(root,encoding='unicode',short_empty_elements=False)
    (OUT / f'{name}.svg').write_text(text+'\n',encoding='utf-8')


if __name__ == '__main__':
    for style in STYLES.strip().splitlines():
        build(style)
