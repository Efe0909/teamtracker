#!/usr/bin/env bash
# Demo ara ve son urunlerini temizle; kaynaklara ve veritabanina dokunma.
set -euo pipefail

demo_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)
dry_run=false
case "${1:-}" in
  "") ;;
  --dry-run) dry_run=true ;;
  -h|--help)
    echo "Usage: demo/clean.sh [--dry-run]"
    echo "Remove demo/guide and demo/out (captures, guides, logs, media and snapshots)."
    echo "Stop the demo stack first. Custom --out/--dir paths are not removed."
    exit 0
    ;;
  *) echo "Unknown argument: $1" >&2; exit 2 ;;
esac
if (( $# > 1 )); then
  echo "Usage: demo/clean.sh [--dry-run]" >&2
  exit 2
fi

for artifact in guide out; do
  target="$demo_dir/$artifact"
  if [[ -e "$target" || -L "$target" ]]; then
    if "$dry_run"; then
      printf 'Would remove: %s\n' "$target"
    else
      # Sembolik bagin hedefini izleme; yalniz demo altindaki girisi sil.
      rm -rf -- "$target"
      printf 'Removed: %s\n' "$target"
    fi
  fi
done
