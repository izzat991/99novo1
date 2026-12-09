"""Generate short, local simulated rides near the fixed Fortaleza position."""

import json
from pathlib import Path

ORIGIN = [-38.560536, -3.7918]
PLACES = {
    "embarque_a": {"address": "Embarque próximo, Fortaleza", "coordinate": [-38.556, -3.788]},
    "destino_a": {"address": "Destino próximo, Fortaleza", "coordinate": [-38.551, -3.784]},
    "embarque_b": {"address": "Embarque próximo, Fortaleza", "coordinate": [-38.565, -3.786]},
    "destino_b": {"address": "Destino próximo, Fortaleza", "coordinate": [-38.571, -3.783]},
    "embarque_c": {"address": "Embarque próximo, Fortaleza", "coordinate": [-38.559, -3.797]},
    "destino_c": {"address": "Destino próximo, Fortaleza", "coordinate": [-38.553, -3.802]},
}
PAIRS = [("embarque_a", "destino_a"), ("embarque_b", "destino_b"), ("embarque_c", "destino_c")]


def local_approach(start, end):
    """Build a private local approach line without sending the driver location out."""
    points = []
    for index in range(9):
        progress = index / 8
        points.append([
            round(start[0] + (end[0] - start[0]) * progress, 5),
            round(start[1] + (end[1] - start[1]) * progress, 5),
        ])
    distance = sum(
        ((points[index][0] - points[index - 1][0]) ** 2 + (points[index][1] - points[index - 1][1]) ** 2) ** 0.5
        for index in range(1, len(points))
    ) * 111000
    return {"distanceMeters": round(distance), "durationSeconds": round(distance / 7), "coordinates": points}


presets = []
for pickup_key, dropoff_key in PAIRS:
    pickup = PLACES[pickup_key]
    dropoff = PLACES[dropoff_key]
    presets.append({
        "id": f"{pickup_key}-{dropoff_key}",
        "pickup": pickup,
        "dropoff": dropoff,
        "approach": local_approach(ORIGIN, pickup["coordinate"]),
        "trip": local_approach(pickup["coordinate"], dropoff["coordinate"]),
    })

output = Path(__file__).resolve().parents[1] / "lib" / "ride-presets.json"
output.write_text(json.dumps(presets, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
print(f"Wrote {len(presets)} routes to {output}")
