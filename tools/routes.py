"""Rebuild eastern corridors from OSRM responses. Requires numpy and scipy."""
import argparse
import json
from pathlib import Path
import time
from urllib.request import urlopen

import numpy as np
from scipy.ndimage import gaussian_filter1d

# OSRM waypoints are longitude, latitude. Keep intermediate towns on the route.
SOURCES = {
    'sps-ngn': '38.135,56.31;38.665,56.034;38.444,55.854',
    'ngn-klm': '38.444,55.854;38.96,55.812;38.72,55.32;38.767,55.097',
    'klm-srp': '38.767,55.097;38.176,55.11;37.403,54.917',
    'vld-rzn': '40.407,56.13;40.172,55.13;39.735,54.63',
    'rzn-ksm': '39.735,54.63;41.395,54.937',
    'murom': '41.395,54.937;42.052,55.578',
}
# Anchors match buildNetwork, CITIES and EXITS in index.html.
J7, J5, J2 = (1338.8, -229.7), (894.5, 900), (-81.8, 1275)
TUMA, KASIMOV = (3010, 1137), (3885, 1516)
FORK = (40.551061, 55.146364)
# Source, ends of the part not shared with another road, game anchors, smoothing radius.
SECTIONS = {
    'sps-ngn': ('sps-ngn', (38.2,56.29), (38.444,55.854), (534,-1036), (851,-209), 75),
    'j7-j5': ('ngn-klm', (38.96,55.812), (38.49,55.28), J7, J5, 72),
    'j5-j2': ('klm-srp', (38.42,55.23), (37.56,55.04), J5, J2, 68),
    'rzn-tuma': ('rzn-ksm', (39.735,54.63), FORK, (2181,2087), TUMA, 50),
    'tuma-ksm': ('rzn-ksm', FORK, (41.395,54.937), TUMA, KASIMOV, 50),
    'vld-tuma': ('vld-rzn', (40.407,56.13), FORK, (2871,-691), TUMA, 50),
    'ksm-x_mur': ('murom', (41.395,54.937), (42.052,55.578), KASIMOV, (4550,330), 50),
}


def distances(points):
    return np.r_[0, np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))]


def sample(points, spacing):
    d = distances(points)
    ticks = np.linspace(0, d[-1], round(d[-1]/spacing)+1)
    return np.column_stack([np.interp(ticks, d, axis) for axis in points.T])


def project(points, start, end, a, b, radius):
    scale = np.array([1040, -1855])  # Approximate local projection, 1:60.
    def nearest(pt):
        dist = np.linalg.norm((points-pt)*scale, axis=1)
        if dist.min() > 70:
            raise ValueError(f'Route no longer reaches {pt}')
        return dist.argmin()
    i, j = nearest(start), nearest(end)
    if i >= j:
        raise ValueError('Reversed or missing OSRM segment')
    p = points[i:j+1]*scale
    d = distances(p)
    ticks = np.linspace(0, d[-1], int(d[-1]/4))
    path = np.column_stack([np.interp(ticks, d, axis) for axis in p.T])
    path = gaussian_filter1d(path, radius/4, axis=0, mode='nearest')
    # Distribute endpoint corrections gradually, without a kink at either junction.
    path += np.linspace(a-path[0], b-path[-1], len(path))
    return sample(path, 48)[1:-1].round(1).tolist()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('cache', type=Path)
    parser.add_argument('--fetch', action='store_true', help='Download missing OSRM responses')
    parser.add_argument('--write', action='store_true', help='Update the embedded game data')
    args = parser.parse_args()
    sources = {}
    for key, coords in SOURCES.items():
        file = args.cache / (key+'.json')
        if not file.exists() and args.fetch:
            args.cache.mkdir(parents=True, exist_ok=True)
            url = 'https://router.project-osrm.org/route/v1/driving/'+coords+'?overview=full&geometries=geojson'
            with urlopen(url, timeout=45) as response:
                data = json.load(response)
            if data.get('code') != 'Ok':
                raise ValueError(key)
            file.write_text(json.dumps(data))
            time.sleep(1.2)
        sources[key] = np.array(json.loads(file.read_bytes())['routes'][0]['geometry']['coordinates'])
    html = Path(__file__).resolve().parents[1] / 'index.html'
    raw = html.read_bytes()
    prefix = b'const ROAD_SHAPES = '
    old = raw.split(prefix, 1)[1].split(b';', 1)[0]
    shapes = json.loads(old)
    for key, (source, *settings) in SECTIONS.items():
        points = project(sources[source], *settings)
        print(key, len(points), 'unchanged' if shapes[key] == points else 'changed')
        shapes[key] = points
    if args.write:
        new = json.dumps(shapes, separators=(',', ':')).encode()
        html.write_bytes(raw.replace(prefix+old, prefix+new, 1))


if __name__ == '__main__':
    main()
