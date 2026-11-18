U2NETP on-device background-removal model
Source: https://github.com/xuebinqin/U-2-Net
ONNX conversion: https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx
MD5: 8e83ca70e441ab06c318d82300c84806
License: Apache-2.0, see U2NET-LICENSE.txt.
The model runs locally. It is a compact general foreground model, not a clothing-specific segmenter.

Recognition uses the FashionCLIP image encoder (MIT), distributed as quantized ONNX weights:
https://huggingface.co/patrickjohncyh/fashion-clip
https://huggingface.co/ff13/fashion-clip/tree/0f99955d944c39bfd9d035a02ac273c7a44a406b
Only the 89 MB vision encoder downloads on first use. The browser caches it for offline use.
The bundled garment vectors come from the matching text encoder. Regenerate them from
the landing directory with node scripts/prepare-garment-vectors.mjs after editing the prompts.
