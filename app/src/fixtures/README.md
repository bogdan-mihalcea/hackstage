# API fixtures

| Route | Fixture file(s) |
|---|---|
| GET /api/ping | ping.json |
| GET /api/songs | songs.json |
| GET /api/songs/{id}/lot | lot-half-rendered.json, lot-corrected-v2.json |
| POST /api/songs/{id}/generate | generate.json |
| POST /api/variants/{id}/correct | correct-in-progress.json, correct-accepted.json, correct-rejected.json |
| POST /api/variants/{id}/approve | approve.json |
| POST /api/k/{token}/open | kit-open.json |
| POST /api/k/{token}/fan-clips | fan-clip-create.json |
| GET /api/fan-clips/{id} | fan-clip-in-progress.json, fan-clip-ready.json, fan-clip-error.json, fan-entry-created.json, fan-entry-measured.json |
| POST /api/fan-clips/{id}/tiktok/connect | connects `@fan.de.proba` after a short delay, without opening a browser |
| GET /api/fan-clips/{id}/tiktok/videos | tiktok-videos.json |
| POST /api/fan-clips/{id}/entry | fan-entry-measured.json for `video_id`, fan-entry-created.json for `post_url` |
| POST /api/fan-clips/{id}/saved | no response body |
| POST /api/k/{token}/share | no response body |
| PUT /api/fan-clips/{id}/consent | fan-clip-consent.json |

## Names not fixed by plan/03

The following nesting and field names follow the proposed shapes supplied with this task:

- Every error response uses message.
- Ping uses ok, name and time. Songs are nested under songs, with id, title, artist, status, duration, is_demo, is_stage, and batch_id on each song.
- Lot uses song, batch, fragments, and variants. Their fields are respectively id/title/artist/status; batch_id/number/ai_mode/started_at/first_clip_ready_at/ready_at; id/position/kind/start/end/reason/fan_prompt; and id/fragment_id/format/status/approved_version_id/corrections_count/correction_seconds/kit/versions. Kit contains token and url.
- A version uses id/number/parent_id/author/render_status/render_ms/video_url/poster_url/message/checks/changes/plan/suggestions. Changes uses author/mode/summary/changed/kept/rejected.
- The plan uses format/fragment/duration/accent/ai_label/shots/texts/lyrics. Shots use id/footage_id/label/in/start/duration/chosen_by; texts use id/role/text/line_id/start/end/position/chosen_by/words; lyric lines use id/start/end/text/words, with section and fixed_from optional.
- Generate request and response use request_id, status, and batch_id. Correct requests use instruction/base_version_id/request_id; responses use status/request_id/version_id, with rejected containing mode/summary/reasons.
- Approve request uses version_id. Its response uses variant_id/approved_version_id/kit.
- Kit open uses entry in its request body and X-Fan-Key as a header. Its response uses version_id/title/artist/fan_prompt/duration/limits/audio_url/lyrics/clip/layout/ai_label. Limits use min_seconds/max_seconds; clip uses video_url/poster_url; layout uses center_y/max_width/font_size.
- Fan-clip creation multipart fields are video/duration_ms/audio_offset_ms/source/request_id; its response uses status/request_id/fan_clip_id. Fan-clip status uses id/status/message/warning/video_url/poster_url/render_ms/display_consent.
- Consent request uses consent; its response uses id/display_consent.
- Campaign is optional on kit open and uses id/partner_name/title/reward/rules/hashtag/ends_at/entry_open. Campaign entry is optional on fan-clip status and uses code/status/post_url/post/metrics/tiktok_connected; post uses author/title/thumbnail_url and metrics use views/likes/comments/shares/measured_at. The entry and metrics fields follow the fixed campaign contract in plan/03.

## Invented campaign fixture values

The campaign, account, video list and entry fields follow plan/03. The fictional account `@fan.de.proba` has three invented posts with 19-digit string IDs and one suggested post. Choosing a post returns a verified entry with the selected post's title, views and likes. Pasting a link returns a submitted entry with no metrics. Both use the invented entry code `7KQ-4P2`. The app labels fixture figures in the list and entry card `Date de probă`.

The fixture fan-clip response returns the connected account and entry for the current session. Starting a new fan clip resets both.
