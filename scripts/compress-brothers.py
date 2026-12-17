"""生成 Windows 语音后运行一次。只在制作时需要 lameenc 1.8.1。"""
import base64
import io
import json
from pathlib import Path
import wave

import lameenc


def compress(encoded):
    with wave.open(io.BytesIO(base64.b64decode(encoded))) as wav:
        if wav.getsampwidth() != 2 or wav.getnchannels() != 1:
            raise ValueError("Expected mono 16-bit voice")
        encoder = lameenc.Encoder()
        encoder.set_channels(1)
        encoder.set_in_sample_rate(wav.getframerate())
        encoder.set_bit_rate(48)
        encoder.set_quality(2)
        data = encoder.encode(wav.readframes(wav.getnframes())) + encoder.flush()
        return base64.b64encode(data).decode("ascii")


if __name__ == "__main__":
    path = Path(__file__).resolve().parents[1] / "client/public/brothers/voices.js"
    text = path.read_text(encoding="utf8")
    if "MP3" not in text.splitlines()[0]:
        clips = json.loads(text.split("const Voices=", 1)[1].strip().rstrip(";"))
        result = {key: compress(clip) for key, clip in clips.items()}
        path.write_text("// MP3 · scripts/compress-brothers.py\nconst Voices=" +
                        json.dumps(result, indent=2) + ";\n", encoding="utf8", newline="\n")
