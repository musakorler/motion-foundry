# A recurring series

Use a dedicated saved profile. The desktop interface controls its palette, camera, motion, duration, 3D direction and creative memory. Change the sample titles in [examples/series.json](../examples/series.json) and copy your queue to `projects/series/queue.json`. The folder is private to this checkout. One simple way to create the first queue is `npm run mf -- init-series`. It never replaces your existing file.

```sh
npm run mf -- plan
npm run mf -- daily
npm run mf -- schedule 09:00
```

The first command is read-only. The second makes one local film now. The last keeps a foreground process running and checks the time in the queue’s IANA time zone every 20 seconds. Keep that terminal open and the computer awake. For a persistent service, use your OS scheduler to run an absolute Node executable and the absolute path of src/cli.js with argument daily. Match the scheduler’s zone to the queue's. The installer creates no background services.

## Decision tree

1. A matching profile and calendar date in export history returns the existing file. If no unused entry remains, return queue-empty. Append a fresh brief to resume. Titles and subtitles are normalized and hashed together. Paraphrases still need human review.
2. The first film uses the profile unchanged. After that, consider only the axes allowed in vary. Retain all other settings. An empty list locks every axis. Seeds advance deterministically. Evaluate each one-axis change against the latest four exports for this profile.
3. Rank each change by the smoothed mean of up to ten related user ratings, centred on 3 with three neutral prior observations. Add one point for the rotation slot, subtract four per repeated combination and 0.35 per recent use of that value. A result is a creative suggestion. It has no link to platform analytics.
4. Export one item to a temporary directory, decode the video and measure audio. Check the advertised codec, dimensions, frame count, duration, blank frames, overall animation, ink contrast and audio levels. A failed technical check stops delivery. Review still-segment warnings. Save the source project, decisions, MP4, cover, hash and technical report together by renaming the directory. One checkout has one export lock.
5. Review in Studio and submit actual feedback. Free-form memory and written feedback inform the creative assistant. The automatic local queue uses numeric ratings and structured preferences only. Manual renders are always possible.

## Editorial review

Inspect the opening, the largest move, the transition to the closing line and the final hold at phone size. Compare the two closest earlier films. Check every factual claim against a source. An optional source field on a queue entry is a record, never a network request. Rate accuracy, story, visuals, legibility, identity and sound, and originality out of 20, 20, 20, 15, 15 and 10 respectively. For an independently reviewed series use the lower assessment and require 88 overall, 80% per dimension and no material defects. Revise and repeat on the actual new file. If an independent reviewer is unavailable, label that step pending. Only technical checks are automatic.

Keep exports intact. Removing an export removes its history from this checkout. Back up projects, exports and .motion/active.json to a private location before migrating. Nothing is published by the renderer.
