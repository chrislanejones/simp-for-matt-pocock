#!/usr/bin/env bash
# make-audio.sh: narrate lessons as MP3s for the landing page's listen buttons.
# Usage: scripts/make-audio.sh learn/<track>/lessons/<lesson>.html [...]
#   (no args = every lesson that has no MP3 yet)
# Writes learn/<track>/audio/<lesson>.mp3 plus a .txt transcript next to it.
# The voice is smart-voice's default, Emma (edge-tts), with a local Kokoro
# fallback. Working copies also go to smart-voice's audio-notes folder.
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
sv="${SMART_VOICE:-$HOME/repo/smart-voice}"
notes="$sv/audio-notes"
stamp="$(date +%m-%d-%Y)"
[[ -x "$sv/speak" ]] || { echo "smart-voice not found at $sv" >&2; exit 1; }

if [[ $# -eq 0 ]]; then
  set --
  for f in "$root"/learn/*/lessons/*.html; do
    t="$(dirname "$(dirname "$f")")"; b="$(basename "$f" .html)"
    [[ -s "$t/audio/$b.mp3" ]] || set -- "$@" "$f"
  done
fi

for f in "$@"; do
  f="$(readlink -f "$f")"
  track_dir="$(dirname "$(dirname "$f")")"
  track="$(basename "$track_dir")"
  base="$(basename "$f" .html)"
  mkdir -p "$track_dir/audio"
  txt="$notes/$stamp-$track-$base.txt"
  mp3="${txt%.txt}.mp3"
  python3 "$root/scripts/narrate.py" "$f" "$txt"
  echo "$(wc -w < "$txt") words: $track/$base" >&2
  "$sv/speak" "$txt" "$mp3"
  # Keep speech small in git: 48 kbps mono is plenty for a voice.
  ffmpeg -loglevel error -y -i "$mp3" -ac 1 -ar 24000 -codec:a libmp3lame -b:a 48k "$track_dir/audio/$base.mp3"
  cp "$txt" "$track_dir/audio/$base.txt"
  echo "Done: $track/audio/$base.mp3 ($(ffprobe -v error -show_entries format=duration -of csv=p=0 "$track_dir/audio/$base.mp3" | cut -d. -f1) s)" >&2
done
