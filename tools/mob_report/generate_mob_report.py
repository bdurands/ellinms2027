"""
Genera un reporte de monstruos (nivel, HP, EXP) y sus drops para Cosmic v83.

Fuentes:
  - wz/Mob.wz/*.img.xml            -> stats del monstruo (level, maxHP, exp, boss)
  - wz/String.wz/*.img.xml         -> nombres de monstruos e items
  - src/main/resources/db/data/152-drop-data.sql        -> drops por monstruo
  - src/main/resources/db/data/151-global-drop-data.sql -> drops globales

Salida (tools/mob_report/output/):
  - mobs.csv        una fila por monstruo
  - drops.csv       una fila por drop
  - mob_report.html reporte interactivo (buscar, ordenar, simular rates)

Uso:  python tools/mob_report/generate_mob_report.py
Nota: chance en la DB es sobre 1.000.000 (999999 = ~100%). itemid 0 = mesos.
"""
import csv
import math
import json
import re
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WZ = ROOT / "wz"
DATA = ROOT / "src" / "main" / "resources" / "db" / "data"
OUT = Path(__file__).resolve().parent / "output"


def load_names(xml_file: Path) -> dict:
    """Devuelve {id:int -> nombre} para cualquier imgdir numerico con <string name="name">."""
    names = {}
    if not xml_file.exists():
        return names
    for el in ET.parse(xml_file).getroot().iter("imgdir"):
        n = el.get("name", "")
        if n.isdigit():
            s = el.find("string[@name='name']")
            if s is not None:
                names[int(n)] = s.get("value", "")
    return names


def load_mobs(mob_names: dict) -> dict:
    mobs = {}
    for f in sorted((WZ / "Mob.wz").glob("*.img.xml")):
        mob_id = int(f.name.split(".")[0])
        info = ET.parse(f).getroot().find("imgdir[@name='info']")
        if info is None:
            continue

        def val(key, default=0):
            e = info.find(f"*[@name='{key}']")
            if e is None:
                return default
            try:
                return int(float(e.get("value", default)))
            except ValueError:
                return default

        mobs[mob_id] = {
            "id": mob_id,
            "name": mob_names.get(mob_id, ""),
            "level": val("level"),
            "hp": val("maxHP"),
            "mp": val("maxMP"),
            "exp": val("exp"),
            "boss": val("boss"),
            "undead": val("undead"),
        }
    return mobs


ROW_RE = re.compile(r"\(\s*(-?\d+)\s*,\s*(-?\d+)\s*,\s*(-?\d+)\s*,\s*(-?\d+)\s*,\s*(-?\d+)\s*,\s*(-?\d+)\s*(?:,\s*'([^']*)')?\s*\)")


def load_drops(sql_file: Path):
    rows = []
    text = sql_file.read_text(encoding="utf-8", errors="ignore")
    for m in ROW_RE.finditer(text):
        a, item, mn, mx, quest, chance, comment = m.groups()
        rows.append({
            "dropper": int(a), "item": int(item), "min": int(mn), "max": int(mx),
            "quest": int(quest), "chance": int(chance), "comment": comment or "",
        })
    return rows


def read_config_number(key: str, default: float) -> float:
    m = re.search(rf"^\s*{key}\s*:\s*([0-9.]+)", (ROOT / "config.yaml").read_text(encoding="utf-8"), re.M)
    return float(m.group(1)) if m else default


def read_mob_exp_overrides() -> dict:
    overrides = {}
    in_block = False
    for line in (ROOT / "config.yaml").read_text(encoding="utf-8").splitlines():
        if re.match(r"^\s*MOB_EXP_OVERRIDES\s*:", line):
            in_block = True
            continue
        if in_block:
            if line.strip() == "" or line.lstrip().startswith("#"):
                continue
            m = re.match(r"^\s{6,}(\d+)\s*:\s*([0-9.]+)", line)
            if m:
                overrides[int(m.group(1))] = float(m.group(2))
            else:
                in_block = False
    return overrides


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    mob_exp_rate = read_config_number("MOB_EXP_RATE", 1.0)
    mob_exp_threshold = int(read_config_number("MOB_EXP_RATE_THRESHOLD", 0))
    mob_exp_overrides = read_mob_exp_overrides()
    s = WZ / "String.wz"
    mob_names = load_names(s / "Mob.img.xml")
    item_names = {}
    for fn in ("Eqp", "Consume", "Etc", "Ins", "Cash", "Pet"):
        item_names.update(load_names(s / f"{fn}.img.xml"))

    mobs = load_mobs(mob_names)
    drops = load_drops(DATA / "152-drop-data.sql")
    global_drops = load_drops(DATA / "151-global-drop-data.sql")

    def item_name(i):
        return "Mesos" if i == 0 else item_names.get(i, f"#{i}")

    drop_count = {}
    for d in drops:
        d["item_name"] = item_name(d["item"])
        d["mob_name"] = mobs.get(d["dropper"], {}).get("name") or mob_names.get(d["dropper"], "")
        d["pct"] = round(d["chance"] / 10000, 4)
        drop_count[d["dropper"]] = drop_count.get(d["dropper"], 0) + 1
    for d in global_drops:
        d["item_name"] = item_name(d["item"])
        d["pct"] = round(d["chance"] / 10000, 4)

    for m in mobs.values():
        # Igual que Monster.getAdjustedExp() en el servidor
        if m["id"] in mob_exp_overrides:
            r = mob_exp_overrides[m["id"]]
            m["exp_adj"] = max(1, math.floor(m["exp"] * r)) if (m["exp"] > 0 and r > 0 and r != 1.0) else m["exp"]
        elif mob_exp_rate > 0 and mob_exp_rate != 1.0 and m["exp"] > mob_exp_threshold:
            m["exp_adj"] = max(1, math.floor(m["exp"] * mob_exp_rate))
        else:
            m["exp_adj"] = m["exp"]
        m["exp_per_hp"] = round(m["exp"] / m["hp"], 4) if m["hp"] else 0
        m["drops"] = drop_count.get(m["id"], 0)

    mob_list = sorted(mobs.values(), key=lambda m: (m["level"], m["id"]))

    with open(OUT / "mobs.csv", "w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=["id", "name", "level", "hp", "mp", "exp", "exp_adj", "exp_per_hp", "boss", "undead", "drops"])
        w.writeheader()
        w.writerows(mob_list)

    with open(OUT / "drops.csv", "w", newline="", encoding="utf-8-sig") as f:
        w = csv.writer(f)
        w.writerow(["mob_id", "mob_name", "item_id", "item_name", "min", "max", "quest_id", "chance_raw", "chance_pct_1x"])
        for d in sorted(drops, key=lambda d: (d["dropper"], -d["chance"])):
            w.writerow([d["dropper"], d["mob_name"], d["item"], d["item_name"], d["min"], d["max"], d["quest"], d["chance"], d["pct"]])

    payload = {
        "mob_exp_rate": mob_exp_rate,
        "mob_exp_threshold": mob_exp_threshold,
        "mobs": mob_list,
        "drops": [{k: d[k] for k in ("dropper", "item", "item_name", "min", "max", "quest", "chance")} for d in drops],
        "global": [{k: d[k] for k in ("item", "item_name", "min", "max", "quest", "chance", "comment", "dropper")} for d in global_drops],
    }
    template = (Path(__file__).resolve().parent / "template.html").read_text(encoding="utf-8")
    html = template.replace("/*__DATA__*/null", json.dumps(payload, ensure_ascii=False))
    (OUT / "mob_report.html").write_text(html, encoding="utf-8")

    print(f"MOB_EXP_RATE: {mob_exp_rate} (solo EXP base > {mob_exp_threshold}) | Overrides: {len(mob_exp_overrides)}")
    print(f"Monstruos: {len(mob_list)} | Drops: {len(drops)} | Drops globales: {len(global_drops)}")
    print(f"Salida en: {OUT}")


if __name__ == "__main__":
    main()
