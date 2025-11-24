#!/usr/bin/env python3
import json
import os
import sys
from pathlib import Path


def main():
    if len(sys.argv) < 2:
        print("Usage: transcribe_whisperx.py <media-path>", file=sys.stderr)
        sys.exit(1)

    media_path = Path(sys.argv[1])
    if not media_path.exists():
        print(f"Media not found: {media_path}", file=sys.stderr)
        sys.exit(1)

    try:
        import torch  # type: ignore
        import whisperx  # type: ignore
    except ImportError:
        print("WhisperX not available", file=sys.stderr)
        sys.exit(1)

    device = "cuda" if torch.cuda.is_available() else "cpu"
    batch_size = int(os.getenv("WHISPERX_BATCH_SIZE", "16"))
    model_name = os.getenv("WHISPERX_MODEL", "large-v2")

    model = whisperx.load_model(model_name, device, compute_type=os.getenv("WHISPERX_COMPUTE_TYPE", "float16" if device == "cuda" else "int8"))
    alignment_model, metadata = whisperx.load_align_model(language_code="en", device=device)
    diarize = os.getenv("WHISPERX_DIARIZE", "0") == "1"
    diarize_model = None
    if diarize:
        diarize_model = whisperx.DiarizationPipeline(use_auth_token=os.getenv("HF_TOKEN", None), device=device)

    audio = whisperx.load_audio(str(media_path))
    result = model.transcribe(audio, batch_size=batch_size)
    result_aligned = whisperx.align(result["segments"], alignment_model, metadata, audio, device, return_char_alignments=False)

    diarize_segments = []
    if diarize_model:
        diarize_segments = diarize_model(str(media_path))
        result_aligned = whisperx.assign_word_speakers(diarize_segments, result_aligned)

    segments = []
    for idx, segment in enumerate(result_aligned["segments"]):
        words = []
        for word in segment.get("words", []):
            words.append(
                {
                    "id": f"{segment['id']}-{len(words)}",
                    "text": word.get("word", "").strip(),
                    "start": float(word.get("start", segment["start"])),
                    "end": float(word.get("end", segment["end"])),
                    "confidence": float(word.get("score", 0.9)),
                    "speaker": word.get("speaker"),
                }
            )
        segments.append(
            {
                "id": segment.get("id", idx),
                "start": float(segment.get("start", 0)),
                "end": float(segment.get("end", 0)),
                "speaker": segment.get("speaker"),
                "text": segment.get("text", "").strip(),
                "words": words,
            }
        )

    output = {
        "language": result.get("language", "en"),
        "duration": float(result.get("duration", 0)),
        "segments": segments,
        "sourcePath": str(media_path),
        "rawText": " ".join([segment["text"] for segment in segments]),
    }

    print(json.dumps(output))


if __name__ == "__main__":
    main()
