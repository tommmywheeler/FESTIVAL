# Mud and Glory

A pixel-art festival tycoon game. Start with an empty patch of grass, build stages, food stalls, loos and campsites, book made-up acts, set prices and rules, then run the festival live. It happens once a year, so budget well.

Play: https://tommmywheeler.github.io/FESTIVAL/

Every push to `main` deploys the site through GitHub Pages.

## How it is put together

`index.html` is the whole game and is built from `src/`. Edit the source files, then run `python3 build.py`. Do not edit `index.html` by hand.

| File | What is in it |
| --- | --- |
| `data.js` | Acts, buildings, traders, licences, roaming entertainers |
| `sim.js` | The planning year: money, tickets, reputation, scheduling, placement rules |
| `layout.js` | How well each building is placed, and why |
| `live.js` | The festival itself: people, queues, problems, entertainers |
| `art.js` | Building models |
| `pixel.js` | Turning models into pixel sprites, people, icons |
| `view.js` | The map: camera, dragging, drawing, lighting |
| `ui.js` | Windows, buttons, saving, main loop |
| `style.css`, `shell.html` | Styles and the page around the game |

Games are saved in the browser.
