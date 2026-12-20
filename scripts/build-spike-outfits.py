"""Generate original, three-times resolution uniform layers. Run with Python + resvg-py."""
import re
from pathlib import Path
from resvg_py import svg_to_bytes

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'public/assets/the-spike-parts/spike19'
SKIN = dict(re.findall(r"id: '(\w+)',[\s\S]*?palette: \{\s*skin: '(#\w+)'", (ROOT/'src/data/characters.ts').read_text(encoding='utf8')))
# top, accent, bottoms, sleeve cut, bottom cut, collar/panel design, sock, knee
KITS = """
haru e7f2e6 367466 224941 short shorts polo f9f5fa 303141
mei ebf5e8 3f8552 204636 short shorts crew ffffff 303141
aoi fff1df 34836b 222942 cap shorts cross ffffff 2e3043
celeste 2b1c40 ac5add 251b39 short shorts panel f5e2fc 957b95
hana fff3e9 ef7147 2e3552 cap shorts sash fff9f7 272839
fuyumi f0f3ff 456fb4 283866 tank tights zip fdfaff 262a4b
hinata fff3e9 f98329 692934 short shorts cross fff9ec 702c2a
kaede fff4ef f25226 672733 elbow shorts sash ffffff 55232d
kairi e4fbff 26afbe 143a4c tank shorts sash f8ffff 353743
kaya 27273e 8c253a 751d33 tank tights panel faf4ed 241f34
kuroe fff0e7 56478c 302b53 tank tights cross fdfaff 2a2340
mio fff5e9 5186c9 253665 long skirt polo ffffff none
nana fff1e0 f1ad24 2e2b53 elbow skirt cross fff9f4 343357
reika dbf6fb 285164 184255 elbow tights zip ffffff 283646
renka fff1e8 d83922 64232b tank tights cross fff7ef 491d23
rin fff1e7 423260 302748 elbow tights cross ffffff 282338
sena dff7fc 3c9dd2 16405b short skirt cross ffffff none
shiori ffffff 598cd4 263967 short skirt sash ffffff 282a4b
sora 27283d 9b3940 672032 tank skirt sash 282338 272238
toma edf6ed 2d6649 173f34 tank shorts crew ffffff 242335
tsubaki fbf9ff 8870be 313965 long shorts cross ffffff 353157
valkyrie 282049 555bff 231d49 short shorts panel f6ebff 957b95
yuki 26273c 922736 611d2d long shorts zip fbf3ee 262132
nishikawa 211d23 ffaf2f 211d22 short loose panel 22212b 25212a
nc_nhan 18161c dc121c 19181e tank loose cross f7f4ff 16141a
cn_nghiem 252128 d4cbd3 201f25 stripe loose crop 211e26 none
"""


def path(color, d, opacity=1):
    return f'<path fill="{color}" opacity="{opacity}" d="{d}"/>'


def layer(color, shape, paint, transform=''):
    return (f'<g transform="{transform}"><clipPath id="cut"><path d="{shape}"/></clipPath>'
            f'<g clip-path="url(#cut)">{path(color,shape)}{paint}</g></g>')


def build(row):
    name, shirt, accent, shorts, sleeve, cut, motif, sock, knee = row.split()
    top, trim, pants, socks, pad = ['#'+v for v in (shirt,accent,shorts,sock,knee)]
    skin = SKIN[name]
    white, ink = '#fff','#161532'
    directory = OUT / name
    directory.mkdir(exist_ok=True)

    def save(part,w,h,content):
        svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}">{content}</svg>'
        (directory/f'{part}.png').write_bytes(svg_to_bytes(svg_string=svg,skip_system_fonts=True))

    # Shoulder cap and ribcage. The renderer adds the number after baking.
    chest = 'M159 149Q155 110 209 97Q310 90 334 118Q362 154 344 218L331 288L176 287Z'
    bib = path(ink,'M157 110L218 174L191 160L219 250L260 224L218 270L260 288H160Z M320 282L346 171L356 290Z',.18)
    bib += path(white,'M179 126Q218 86 293 106L235 110L248 122L209 115Z M223 167L242 145L284 152Z',.27)
    if motif == 'sash':
        bib += path(trim,'M159 260L337 108L354 126L159 298Z M164 248L334 103L342 103L164 254Z')
        bib += path(white,'M168 264L275 179L168 278Z',.45)
    else:
        bib += path(trim,'M151 120L198 149L221 222L191 294H167L198 219Z M361 190L320 274L319 291H355Z')
        bib += path(white,'M173 155L212 220L183 282L202 220Z',.64)
    bib += path(trim,'M212 91L281 149L327 100L316 89L279 131L232 89Z')
    bib += path(skin,'M232 95L279 129L318 95Z')
    if motif in ('polo','zip'):
        bib += path(trim,'M229 86L275 131L235 148Z M277 130L318 90L320 143Z')
        bib += path(ink,'M273 130H278V287H273Z',.45)
    if motif == 'crop':
        bib += path('#d1c9d0','M224 147L331 145V209H224Z') + path('#221e2a','M228 150L262 191L247 162L279 170L310 148L299 185L322 207H250Z')
    save('body',498,384,layer(top,chest,bib))

    waist = 'M135 150H284L295 358Q208 382 125 357L150 256Z'
    folds = path(ink,'M125 169L276 186L165 241L249 219L153 288L273 262L148 331L286 315L253 364H117Z',.17)
    folds += path(white,'M167 222L268 202L227 223L251 219L172 250Z M221 299L274 266L268 278Z',.2)
    if motif == 'crop':
        folds += path(skin,'M122 264L291 236V318H120Z') + path(pants,'M125 306H304V380H125Z')
        for x in range(145,286,24):
            folds += path(trim,f'M{x} 312h10v9h-10Z')
    else:
        folds += path(trim,'M105 145L161 152L183 217L148 322L129 368H94Z M280 185L269 286L300 360H312V160Z')
        folds += path(white,'M157 180L174 218L146 287L165 216Z',.55)
        if motif == 'zip':
            folds += path(ink,'M234 143H239V368H234Z',.46)
        if motif == 'sash':
            folds += path(trim,'M115 263L226 150H259L123 288Z')
        folds += path(ink,'M117 337Q210 361 300 336V390H118Z',.24)
    save('waist',423,519,layer(top,waist,folds))
    save('pelvis',231,231,path(pants,'M12 45H180L172 152Q101 185 17 152Z'))

    for side in 'lr':
        off = 'translate(12 -9)' if side == 'r' else ''
        arm = 'M104 103Q104 62 153 64L344 77Q385 88 361 131L150 144Q104 145 104 103Z'
        length = dict(tank=0,short=226,cap=187,long=399,elbow=371,stripe=227)[sleeve]
        upper = path(top,f'M0 40H{length}V172H0Z')
        if length:
            upper += path(trim,f'M{length-18} 43h12v115h-12Z M{length-27} 43h5v115h-5Z')
            upper += path(trim,'M98 66L260 76L118 85Z')
        lower = ''
        if sleeve == 'long':
            lower = path(top,'M139 55H371V150H139Z') + path(trim,'M332 55H355V155H332Z')
        if sleeve == 'stripe':
            upper += path('#29252e','M227 58H390V156H227Z')
            lower = path('#29252e','M139 55H371V150H139Z')
            upper += ''.join(path(trim,f'M{x} 58h8v100h-8Z') for x in range(231,380,20))
            lower += ''.join(path(trim,f'M{x} 58h8v100h-8Z') for x in range(159,370,20))
        if name in ('mei','renka','kairi','reika','kaede'):
            lower += path(trim,'M306 55H345V150H306Z')
        upper += path(ink,'M82 86L193 123L156 108L364 118L384 158H81Z',.18)
        upper += path(white,'M116 96Q140 58 204 76L148 82Z',.32)
        lower += path(ink,'M132 101L221 118L198 108L382 121V158H121Z',.15)
        save('arm_'+side+'1',537,210,layer(skin,arm,upper,off))
        save('arm_'+side+'2',537,210,layer(skin,'M153 84Q181 67 369 81V130Q167 148 153 128Z',lower,'translate(-3 0)' if side=='r' else ''))

    tights = cut == 'tights'
    thigh = path(pants if tights else skin,'M108 136L463 155Q510 187 464 234L109 252Z')
    thigh += path(ink,'M123 191L290 227L269 213L468 226L460 233L126 248Z',.16)
    if tights:
        thigh += path(trim,'M127 195L424 147L412 163L296 179L338 184Z')
        thigh += path(white,'M231 187L414 153L365 166Z',.7)
    else:
        end = 323 if cut=='loose' else 255 if cut=='skirt' else 229
        spread = 32 if cut=='skirt' else 12 if cut=='loose' else 0
        thigh += path(pants,f'M39 174Q52 119 148 129L{end} {137-spread}L{end-7} {249+spread}L129 264Q40 264 39 216Z')
        thigh += path(trim,f'M56 226L{end-15} 210L{end-17} 226Z M{end-14} {136-spread}l14 1l-7 {112+2*spread}l-14 2Z')
        if cut=='skirt':
            for y in range(138,258,32):
                thigh += path(ink,f'M79 185L237 {y-22}L229 {y}Z',.5)
                thigh += path(white,f'M80 182L228 {y}L228 {y+6}Z',.28)
            thigh += path(white,'M226 108L220 279L214 278L220 109Z')
        else:
            thigh += path(white,f'M63 164L{end-19} 143L114 188L{end-17} 176L73 197Z',.16)
    lower = path(skin,'M45 155Q53 108 114 122L384 138V188L116 205Q45 205 45 155Z')
    if tights:
        lower += path(pants,'M94 118L253 128V195L89 206Z') + path(trim,'M110 130L253 135V140Z')
    start = 311 if tights or name in ('mei','toma','nc_nhan') else 191
    lower += path(socks,f'M{start} {111+start*.07}L385 137V189L{start} {216-start*.07}Z')
    lower += path(ink,'M111 170L230 188L207 177L384 181V188L106 204Z',.16)
    if start < 300:
        band = '#ef5c99' if name=='celeste' else trim
        lower += path(band,'M201 126H215V201H201Z M226 127H235V199H226Z')
    if knee != 'none':
        thigh += path(pad,'M398 149L465 155Q507 194 465 234L398 238Z')
        thigh += path(white,'M409 156L464 162L455 212L417 219Z',.21)
        lower += path(pad,'M45 158Q45 93 141 117V208Q43 223 45 158Z')
        lower += path(white,'M54 157Q59 110 130 121L126 134L93 132Z',.24)
        lower += path(ink,'M54 183L131 194V204Q68 212 54 183Z',.35)
    for side in 'lr':
        save('leg_'+side+'1',537,384,thigh)
        save('leg_'+side+'2',402,318,lower)
        shoe = pants if name in ('kaya','sora','yuki','nishikawa','nc_nhan','cn_nghiem') else '#fbf8ff'
        sole = '#474052' if shoe==pants else '#938899'
        boot = path(sole,'M117 24H193L291 66Q317 76 298 99H117Z')
        boot += path(shoe,'M123 30H191L286 70Q310 80 292 87H123Z')
        boot += path(trim,'M123 38L184 75L244 55L196 84H169L123 59Z M120 93H297L292 99H120Z')
        boot += path(ink,'M219 72L264 64L287 81L250 75L219 85Z',.24)
        boot += path(white,'M194 41L207 46L196 57L183 53Z M216 50L227 55L218 62L207 60Z',.82)
        save('foot_'+side,462 if side=='l' else 258,108,boot if side=='l' else f'<g transform="translate(-90 6)">{boot}</g>')


if __name__ == '__main__':
    for kit in KITS.strip().splitlines():
        build(kit)


