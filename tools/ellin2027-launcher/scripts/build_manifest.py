"""
Genera o actualiza manifest.json para Ellin2027Launcher a partir de tu carpeta del cliente (.img + Ellin2027.exe).

Uso:
  python build_manifest.py --client-dir "C:/Ruta/A/Tu/Cliente" --base-url "https://tu-r2-o-web.com/client" --output "manifest.json"

Si manifest.json ya existe:
  - Detecta automaticamente archivos nuevos, modificados y eliminados
  - Incrementa la version (+1) solo si hubo cambios (o con --force-bump)
  - Agrega el delta en "changes[version]" para que los jugadores solo bajen lo que cambio
  - Conserva tus "news" y "maintenance" existentes
"""
import argparse
import hashlib
import json
from datetime import date
from pathlib import Path

IGNORE_NAMES = {
    "manifest.json",
    "local_version.json",
    "launcher_config.json",
    "Ellin2027Launcher.exe",
    "desktop.ini",
    "thumbs.db",
}
IGNORE_EXTS = {".part", ".tmp", ".log", ".pdb"}


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def scan_client(client_dir: Path) -> dict:
    files = {}
    for p in sorted(client_dir.rglob("*")):
        if not p.is_file():
            continue
        if p.name.lower() in {n.lower() for n in IGNORE_NAMES}:
            continue
        if p.suffix.lower() in IGNORE_EXTS:
            continue
        rel = p.relative_to(client_dir).as_posix()
        files[rel] = {
            "sha256": sha256_file(p),
            "size": p.stat().st_size,
        }
    return files


def main():
    ap = argparse.ArgumentParser(description="Genera manifest.json para Ellin2027Launcher")
    ap.add_argument("--client-dir", required=True, help="Carpeta raiz del cliente (donde esta Ellin2027.exe y los .img)")
    ap.add_argument("--base-url", required=True, help="URL publica donde subiras esos archivos")
    ap.add_argument("--output", default="manifest.json", help="Ruta del manifest.json de salida")
    ap.add_argument("--force-bump", action="store_true", help="Sube la version aunque no haya cambios")
    args = ap.parse_args()

    client_dir = Path(args.client_dir).resolve()
    out_path = Path(args.output).resolve()

    if not client_dir.is_dir():
        raise SystemExit(f"No existe la carpeta: {client_dir}")

    prev = {}
    if out_path.exists():
        prev = json.loads(out_path.read_text(encoding="utf-8"))

    old_files = prev.get("files", {})
    old_version = int(prev.get("version", 0))
    changes = prev.get("changes", {})

    print(f"Escaneando {client_dir} ...")
    new_files = scan_client(client_dir)

    updated = [
        rel for rel, meta in new_files.items()
        if rel not in old_files or old_files[rel].get("sha256") != meta["sha256"]
    ]
    deleted = [rel for rel in old_files if rel not in new_files]

    if old_version == 0:
        new_version = 1
    elif updated or deleted or args.force_bump:
        new_version = old_version + 1
        changes[str(new_version)] = {
            "updated": sorted(updated),
            "deleted": sorted(deleted),
        }
    else:
        new_version = old_version

    news = prev.get("news") or [
        {
            "tag": "LANZAMIENTO",
            "date": date.today().isoformat(),
            "title": "Bienvenidos a Ellin 2027",
            "summary": "Cliente inicial listo para jugar.",
            "notes": [
                "Sistema de parches incrementales por archivos .img activo.",
                "Progresion balanceada y ajustes en monstruos de v83."
            ]
        }
    ]

    manifest = {
        "version": new_version,
        "base_url": args.base_url.rstrip("/"),
        "maintenance": bool(prev.get("maintenance", False)),
        "maintenance_message": prev.get("maintenance_message", "Servidor en mantenimiento."),
        "news": news,
        "files": new_files,
        "changes": changes,
    }

    out_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Manifest v{new_version} guardado en {out_path}")
    print(f"Total archivos: {len(new_files)} | Nuevos/Modificados: {len(updated)} | Eliminados: {len(deleted)}")


if __name__ == "__main__":
    main()
