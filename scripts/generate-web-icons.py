"""Regenerate Expo Web's Ionicons paths after adding icons (requires fontTools)."""

import json
import re
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.ttLib import TTFont

root = Path(__file__).resolve().parents[1]
icons = root / 'node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons'
glyph_map = json.loads((icons / 'glyphmaps/Ionicons.json').read_text(encoding='utf-8'))
names = set()
for component in (root / 'src').rglob('*.jsx'):
    source = component.read_text(encoding='utf-8')
    references = re.findall(r'\b(?:name|icon)=(?:\{([^}]*)\}|([\'"][\w-]+[\'"]))', source)
    for expression, literal in references:
        names.update(re.findall(r'[\'"]([\w-]+)[\'"]', expression or literal))

    # The navigation builds the outline name from its icon key.
    for name in re.findall(r"\bicon:\s*'([\w-]+)'", source):
        names.update((name, f'{name}-outline'))

with TTFont(icons / 'Fonts/Ionicons.ttf') as font:
    glyph_set = font.getGlyphSet()
    cmap = font.getBestCmap()
    paths = {}
    for name in sorted(names & glyph_map.keys()):
        pen = SVGPathPen(glyph_set)
        glyph_set[cmap[glyph_map[name]]].draw(pen)
        paths[name] = pen.getCommands()

output = root / 'src/ui/ionicons.web-glyphs.json'
serialized = json.dumps(paths, indent=2) + '\n'
if not output.exists() or output.read_text(encoding='utf-8') != serialized:
    output.write_text(serialized, encoding='utf-8', newline='\n')
