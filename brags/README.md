# Brags

The videos and slides that show Dockyard off. They are not in Git, because this folder can make them again.

| Folder | What it is | Length |
| --- | --- | --- |
| `first-draft` | The first try: pictures and text on coloured backgrounds, with nine slides | 58 s |
| `blue-hour` | The harbour film, from night to sunrise, with ten slides | 63 s |
| `blue-hour-voiceover` | The same film, with a voice | 63 s |

Each folder has a caption to post with it: `caption.txt`, or `share-copy.txt` in `first-draft`.

## Make them

From the root of the repository:

```bash
sh brags/make.sh blue-hour-voiceover
```

Put one of these in its place for something else:

| Name | What it makes | Time, on a 6-core Intel Mac |
| --- | --- | --- |
| `blue-hour` | `dockyard.mp4`, and the smaller `dockyard-whatsapp.mp4` | 10 minutes |
| `blue-hour-voiceover` | The same two, with the voice. Makes `blue-hour` first if it is not there | 1 minute |
| `slides` | The ten slides and `cover.png`, in `blue-hour` | 20 seconds |
| `first-draft` | `brag.mp4`, `brag.jpg` and nine slides | 3 minutes |
| `all` | All of them, one after another | |

A new video takes the place of the old one. To keep the old one, send the new one to another folder:

```bash
OUT=~/Desktop/brags sh brags/make.sh blue-hour
```

## What it needs

- A Mac with Google Chrome
- Node 22 or newer
- ffmpeg: `brew install ffmpeg`
- For the voice, Kokoro, with Python 3.10 to 3.13. It is on the computer these videos were made on already. Anywhere else, set it up once; the second command fetches about 350 MB:

  ```bash
  python3.11 -m venv ~/.cache/hyperframes-kokoro-venv && ~/.cache/hyperframes-kokoro-venv/bin/pip install kokoro-onnx soundfile
  ```

  ```bash
  HYPERFRAMES_PYTHON=~/.cache/hyperframes-kokoro-venv/bin/python npx hyperframes@0.10.85 tts "Hello" --output /tmp/hello.wav
  ```

  If Kokoro is in another Python, name that one in `KOKORO_PYTHON`.
- For `first-draft`, the internet: it fetches HyperFrames and GSAP

## Change something

**What the voice says, and when.** `blue-hour-voiceover/lines.json`. `at` is the second a line starts, and `by` is when it must be over. Give a line more than one way to say it, and the liveliest take that fits is used. A line that does not fit is marked `TOO LONG`.

**Who speaks.** One voice, or a mix. Now it is half `af_heart` and half `af_sarah`. `am_fenrir` and `am_puck` are lively men.

```bash
VOICES=am_fenrir sh brags/make.sh blue-hour-voiceover
```

**How loud the voice is.** `VOICE=7` in front of the command makes it louder, and `VOICE=3` softer. It is 5 now.

**The words on the film.** The list `say` in `blue-hour/film/film.js`: from second, to second, across, down, size, weight, lines. The slides have theirs in `blue-hour/film/slides.mjs`.

**A quick look.** `DRAFT=1` in front of a command films faster, and grainy. Use it with `OUT`, so that it does not take the place of the good one. For single moments, this writes `look.png`:

```bash
node brags/blue-hour/film/stills.mjs 1,8.6,33,61 24 look
```

## The parts that are made already

The music and the pictures of the app are in Git, so you need nothing else for a new video.

- **Music:** `sh brags/blue-hour/music/make.sh` plays it again from `notes.json`. It needs the sounds of Logic Pro.
- **Pictures of the app:** the scripts in `blue-hour/capture` start Dockyard with made-up people and sums, and write to `shots/`. Build the app first, then:

  ```bash
  cd brags/blue-hour/capture && node cap1.mjs ../../../app/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron ../../../app/dist night
  ```

  `cap1.mjs` takes Home, `cap2.mjs` the tools, and `cap3.mjs` four sites side by side and the PDF. The film wants them as JPG, at most 2600 wide, in `blue-hour/film/shots`.
