"""Puts everything in src/ together into index.html. Run: python3 build.py"""
from pathlib import Path
here = Path(__file__).resolve().parent
read = lambda f: (here / 'src' / f).read_text()
js = '\n'.join(read(f) for f in ['data.js', 'sim.js', 'layout.js', 'live.js', 'art.js', 'pixel.js', 'view.js', 'ui.js'])
page = read('shell.html').replace('/*CSS*/', read('style.css')).replace('/*JS*/', '{\n' + js + '\n}')
(here / 'index.html').write_text(page)
