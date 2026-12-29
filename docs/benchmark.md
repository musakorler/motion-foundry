# Local Film benchmark

Run the optional CPU comparison while other exports are idle.

~~~sh
npm run mf -- benchmark
~~~

The command uses the local FFmpeg and FFprobe executables. It creates a temporary, silent 1920 × 1080 test pattern at 24 fps and transcodes all 48 frames with Film’s documentary grade and x264 settings. Each profile runs three times in alternating order. Every clip is decoded and checked for size, codec, pixel format, duration, frame count and frame rate. Setup and verification time are excluded from the speed measurement. The timed interval includes process startup, decoding, filtering, encoding and writing the MP4.

| JSON field | Meaning |
| --- | --- |
| `standard` | Film’s default encoder, filter and decoder thread counts and measured times |
| `adaptive` | The counts selected for a single HD clip using local CPU and memory capacity |
| `framesPerSecond` | Frames processed per second at the median trial time |
| `timesRealtime` | Seconds of footage processed per second of wall time |
| `recommendation.adaptiveSpeedup` | Default median divided by adaptive median |

If `recommendation.adaptive` is true, consider enabling adaptive threads under **Delivery** in Film. The recommendation requires at least 5% higher throughput at the median and wins in two of three paired trials. The benchmark leaves settings unchanged. Repeat on an idle device if the timings vary significantly. Results apply to this short CPU workload. Longer edits, UHD, different codecs, GPU rendering and AI inference require separate measurement.

The command uses the workspace render lock and needs 128 MiB of free space. It limits each temporary MP4 to 32 MiB, each child process to 30 seconds and the overall processing budget to two minutes. It cleans up temporary files after success or failure. It reads no project footage and contacts no external services.
