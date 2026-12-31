# Writes shared/buildings.json: real building outlines, in metres from the map's origin.
# Usage: python scripts/build_buildings.py san-francisco-downtown.osm.pbf shared/buildings.json
import json, math, sys
import osmium

OX, OY, KY = -122.4195, 37.7918, 111320
KX = KY * math.cos(math.radians(37.78))

def simplify(p, tol):
    if len(p) < 3: return p
    (ax, ay), (bx, by) = p[0], p[-1]
    n = math.hypot(bx - ax, by - ay)
    far, at = 0, 0
    for i, (x, y) in enumerate(p[1:-1], 1):
        d = abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / n if n else math.hypot(x - ax, y - ay)
        if d > far: far, at = d, i
    return [p[0], p[-1]] if far <= tol else simplify(p[: at + 1], tol)[:-1] + simplify(p[at:], tol)

out = []
class Buildings(osmium.SimpleHandler):
    def way(self, w):
        if "building" not in w.tags or w.tags.get("location") == "underground": return
        p = [((n.lon - OX) * KX, (OY - n.lat) * KY) for n in w.nodes if n.location.valid()]
        if len(p) < 4: return
        area = abs(sum(p[i][0] * p[i - 1][1] - p[i - 1][0] * p[i][1] for i in range(len(p)))) / 2
        if area < 60: return
        half = len(p) // 2
        q = simplify(p[: half + 1], 1.5)[:-1] + simplify(p[half:], 1.5)[:-1]
        q = [(round(x), round(y)) for x, y in q]
        if len(q) >= 3: out.append([q[0][0], q[0][1]] + [d for a, b in zip(q, q[1:]) for d in (b[0] - a[0], b[1] - a[1])])

Buildings().apply_file(sys.argv[1], locations=True)
json.dump(out, open(sys.argv[2], "w"), separators=(",", ":"))
print(len(out), "buildings")
