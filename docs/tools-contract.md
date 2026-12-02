# Toolbox contract

Every tool is a `Tool` (`src/lib/tools/contract.ts`) in one file per group, joined in `index.ts`.
`runTool` checks rights, inputs, note and key, then calls `make`. Never call `make` directly.

`fal.ts` exports
`runImage(model, input)` for any image endpoint, and `editImage` / `textToImage` for GPT Image 2.6 Flare at high quality, which every generation and edit uses.
GPT Image results come back as JPEG links that the browser downloads, and Haiku 5.5 checks each one against the prompt (`check.ts`); one rejected picture is made again. Send images as JPEG data URLs from `compose.toJpeg(src)` (PNG where the endpoint says so). Put endpoint ids at the top of your file.

## Endpoints (schemas and prices checked against fal.ai, 2026-12-01)

| Endpoint | Input | Price |
| --- | --- | --- |
| `bria/fibo-edit/sketch_to_colored_image` | `image_url` only: no prompt, no sync_mode | $0.04/image |
| `bria/fibo-edit-1.5/virtual-try-on` | `person_image_url, garment_image_urls[1-3], instruction, aspect_ratio, sync_mode` | $0.04/image |
| `pixelcut/background-removal` | `image_url` (JPEG or PNG), `output_format: "rgba", sync_mode` | $0.016/image |
| `fal-ai/qwen-image-edit-2511-multiple-angles` | `image_urls[], horizontal_angle` (0-360: 90 right, 180 back, 270 left), `vertical_angle` (-30 to 90; we send 0 or 30), `additional_prompt` (added to the endpoint's own prompt), `enable_safety_checker, output_format, sync_mode`. Result is the input's size | $0.035/megapixel (checked 2026-12-02); billed in whole megapixels (a 0.52-megapixel result was billed as 1), so we send at most 1,000,000 pixels |
| `fal-ai/recraft/upscale/crisp` | `image_url` must be PNG, `sync_mode, enable_safety_checker` | $0.004/image |
| `fal-ai/z-image/turbo/tiling/lora` | `prompt, image_size` ("square_hd" = 1024²), `tiling_mode: "both", output_format, sync_mode` | $0.025/megapixel |
| `openai/gpt-image-2.6/sunburst/edit` | `prompt, image_urls[], mask_url` (white = edit, black = keep), `image_size: "auto", quality, output_format, sync_mode` | $1/unit; units per image not published |
| `fal-ai/flux-2/klein/4b/edit` | `prompt, image_urls[1-4], image_size {width,height}, seed, output_format, sync_mode` | $0.01/megapixel |
| `openai/gpt-image-2.6/flare/text-to-image`, `/edit` (`textToImage`, `editImage`) | `prompt, image_size` ({width,height} from `SIZES`, or "auto" to keep the first image's shape), `quality: "high"`, `output_format, sync_mode`; edit adds `image_urls[]` (up to 16) | billed by tokens: about $0.04-0.05 of output per megapixel at high, plus prompt, reasoning and $8 per million reference-image tokens (checked 2026-12-02) |
| `fal-ai/object-removal/mask` | `image_url, mask_url` (white = remove, same size as the image), `model: "best_quality"`, `mask_expansion` 0-50 (default 15), `enable_safety_checker` | $0.006/image |
| `bria/increase-resolution` | `image_url, desired_increase` 2 or 4, `preserve_color, output_type` png/jpeg, `sync_mode` | $0.04/image |
| `ideogram/v4/tiling` | `prompt, image_url` (optional: image-to-image tiling), `strength` 0-1, `tiling_mode: "both"`, `image_size, expansion_model: "None", rendering_speed, output_format, sync_mode, enable_safety_checker` | $0.04/image |

Not used for angles: `fal-ai/flux-2-lora-gallery/multiple-angles` ($0.021/processed megapixel) and `fal-ai/qwen-image-edit-2509-lora-gallery/multiple-angles` ($0.035/megapixel, 90° each way only). Neither takes a prompt, so they can't carry `GUARD`.

Nothing on fal.ai removes watermarks as such. Watermark Removal uses the object-removal mask endpoint.

Never turn off or relax a model's safety settings. Set `enable_safety_checker: true` where it exists.

## Honesty

Describe what a tool does, not more. Sketch rendering, flats, fabric and print previews are visualisations, not tech packs, CAD,
repeat-accurate artwork or colour-accurate production files. Where no dedicated endpoint exists, say so in a short note in the description.
