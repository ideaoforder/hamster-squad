#!/usr/bin/env python3
"""Turn a looping track (a .wav that loops perfectly end to start) into assets/music/<name>.mp3 for the game.

    python3 tools/add_music.py <track.wav> <name> [--no-loop]

MP3s get a little silence added at the start when they're encoded, which makes a click or gap at the loop.
So the file is written as: the track's last half second + the whole track + its first half second, and the game
loops the middle (from LEAD seconds, for the track's own length), which is seamless whatever the encoder added.
Then add the name and its length to MUSIC in src/music.js (this prints the line)."""
import os, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LEAD = 0.5


def main(src, name, loop=True):
    dur = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', src]))
    out = os.path.join(ROOT, 'assets', 'music', name + '.mp3'); os.makedirs(os.path.dirname(out), exist_ok=True)
    if loop:
        f = (f"[0:a]atrim=start={dur - LEAD},asetpts=PTS-STARTPTS[a];[0:a]atrim=end={LEAD},asetpts=PTS-STARTPTS[c];"
             f"[a][0:a][c]concat=n=3:v=0:a=1[o]")
        cmd = ['ffmpeg', '-y', '-v', 'error', '-i', src, '-filter_complex', f, '-map', '[o]']
    else:
        cmd = ['ffmpeg', '-y', '-v', 'error', '-i', src]
    subprocess.check_call(cmd + ['-ar', '48000', '-ac', '2', '-c:a', 'libmp3lame', '-b:a', '160k', out])
    print(f"wrote {os.path.relpath(out, ROOT)} ({os.path.getsize(out) // 1024} KB)")
    print(f"add to MUSIC in src/music.js:  '{name}': {round(dur, 6) if loop else 0},")


if __name__ == '__main__':
    a = [x for x in sys.argv[1:] if not x.startswith('--')]
    if len(a) != 2: sys.exit(__doc__)
    main(a[0], a[1], '--no-loop' not in sys.argv)
