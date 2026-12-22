# Credits and scope

The [90-second Claw World film](docs/tour/claw-world-town.mp4) uses browser captures of Claw World, the town’s Three.js characters and shop rendered frame by frame, original instrumental music, chimes, synthesised fireworks and [English captions](docs/tour/claw-world-town.srt). The finale uses the release preview. The original city artwork, read-only HQ and optional connector predate Round 2. The interactive neighbourhood, shop, comparison runner and film were built during Round 2 with OpenClaw (Ant) and OpenAI Codex.

Private HQ scenes use fictional activity and conversations from a local test gateway. A second local tab joined the temporary review and commented on the proposed stock fix. No real chat or private invitation appears in the film. Pip’s lobby design came from a second test installation.

The NVIDIA OpenShell badge marks a condensed comparison from [shop 2](teddy/recording.json). The file reads were planned checks performed by an isolated worker on fictional data. The [workshop notes](teddy/README.md) cover all five pairs, including both rejected rules. The shop simulates orders locally. The badge identifies the technology used in the test and implies no endorsement.

The Security room also replays a separate [postcard experiment](docs/tour/postcard-output.json). [Reproduce the postcard check](postbox/README.md).

The [MIT licence](LICENSE) covers original Claw World software, including the procedural room code. This independent project is not an official OpenClaw release. No licence to third-party names, trademarks, public project content or other people's media is implied.

* Three.js: MIT. DM Sans and Space Grotesk: SIL OFL 1.1. Natural Earth coastlines: public domain via world-atlas. [Full bundled notices](world/client/credits.txt). The local HQ installs dependencies under their own terms via npm.
* The World includes dated public records, links, attribution and existing V7 demo films. These are not offered as an MIT stock-media or data collection. Retain credits. Review rights to publish, branding and dated material before any public deployment or handover; in particular do not assume redistribution clearance for the older films.
* New screenshots show the software running with invented data. No individual operator's dashboard is included.
* A Night in the City (`world/client/living-hq.mp4`) uses fresh captures from Claw World, including the tour renderer, a fictional showroom, a mock CLI and a local trial street. The setup card summarises measured demo output. It is not a chat transcript. The score was synthesised for this film. The original City Lights MP4 and its soundtrack were not spliced into the new film.
* The narrated [Snow Day demo](docs/tour/snow-day-demo.mp4) combines an original winter camera pass, local browser captures, an animated timeline and the [original score](snow-day/score.mjs). The synthetic narrator is the `bf_emma` voice generated locally with [Kokoro.js 1.2.1](https://www.npmjs.com/package/kokoro-js/v/1.2.1) and [Kokoro-82M v1.0 ONNX](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX). Neither the model weights nor the speech engine are bundled. See the [capture log](snow-day/CAPTURE.md) for the edits, separate trials and original files.
