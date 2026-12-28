"""공유 그림(1200x630)을 그린다. 장소가 바뀔 때만 다시 돌린다: python3 scripts/og.py  (cairosvg, Hahmlet ExtraBold 필요)"""
import json, random, pathlib, html, cairosvg
from concurrent.futures import ProcessPoolExecutor
root = pathlib.Path(__file__).resolve().parent.parent
out = root / 'assets/og'; out.mkdir(parents=True, exist_ok=True)
INK, RED = '#16273a', '#bd3329'
def man(x, y, k, blown=False):
    if blown:
        dots = ''.join(f'<circle cx="{x+random.gauss(0,95)*k:.0f}" cy="{y-abs(random.gauss(0,90))*k:.0f}" r="{random.uniform(4,15)*k:.1f}" fill="#fff" stroke="{INK}" stroke-width="3"/>' for _ in range(46))
        return dots + f'<path d="M{x-70*k} {y+4}l{96*k} {-26*k} 6 {10*k} {-94*k} {26*k}z" fill="{RED}"/>'
    s = f'<g transform="translate({x} {y}) scale({k})" stroke="{INK}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">'
    return s + f'''<ellipse cx="10" cy="4" rx="150" ry="16" fill="#b4c8d8" stroke="none"/><path d="M-105-120l-88-62m24 17l-6-34M105-120l86-70" fill="none"/>
<circle cy="-112" r="118" fill="#fff"/><path d="M-100-62a118 118 0 0 0 200 0a150 130 0 0 1-200 0" fill="#d5e1ea" stroke="none"/><circle cy="-112" r="118" fill="none"/>
<circle cy="-276" r="80" fill="#fff"/><circle cx="-34" cy="-292" r="6" fill="{INK}"/><circle cx="16" cy="-292" r="6" fill="{INK}"/><path d="M-12-276l-62 16 62 9z" fill="#d9772b" stroke-width="5"/><path d="M-32-236q24 14 48-4" fill="none"/>
<path d="M-68-226q68 34 136 0l8 28q-76 38-152 0z M36-212l34 102 32-12-34-100z" fill="{RED}"/><circle cy="-140" r="6" fill="{INK}"/><circle cy="-96" r="6" fill="{INK}"/></g>'''
def draw(name, lines, seed, size=88, blown=False):
    random.seed(seed); pts, x = [], -40
    while x < 1400:
        pts.append((x, random.randint(215, 360))); x += random.randint(75, 150)
    ridge = 'M-40 640 ' + ' '.join(f'L{a} {b}' for a, b in pts) + ' L1400 640z'
    snow = ''.join(f'<circle cx="{random.randint(0,1200)}" cy="{random.randint(0,420)}" r="{random.choice([3,4,5,7])}" fill="#fff"/>' for _ in range(60))
    text = ''.join(f'<text x="70" y="{128+i*size*1.2:.0f}" font-size="{size}" fill="{c}">{html.escape(t)}</text>' for i, (t, c) in enumerate(lines))
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630"><rect width="1200" height="630" fill="#a9bfd0"/><path d="{ridge}" fill="#8ba4b8"/>{snow}
<path d="M0 430Q300 370 640 440T1200 410V630H0z" fill="#fbfcfc"/><path d="M0 520q300-30 620 10" fill="none" stroke="#dbe5ec" stroke-width="6"/>{man(985, 585, 1.18, blown)}
<g font-family="Hahmlet" font-weight="800">{text}<text x="70" y="580" font-size="40" fill="{INK}">눈뭉치</text></g></svg>'''
    cairosvg.svg2png(svg.encode(), write_to=str(out / f'{name}.png'), output_width=1200)
def place(p):
    n = p['name']; draw(p['slug'], [(n, INK), ('언제 뭉쳐질까', RED)], p['slug'], 88 if len(n) < 9 else 70)
if __name__ == '__main__':
    draw('index', [('이번 주 눈사람', INK), ('언제 뭉쳐질까', RED)], 'i', 92)
    draw('why', [('눈이 많아도', INK), ('안 뭉쳐지는 날', RED)], 'w', 92, True)
    with ProcessPoolExecutor(4) as ex: list(ex.map(place, json.load(open(root / 'data/places.json'))))
