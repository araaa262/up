import { createServerFn } from "@tanstack/react-start";

const API = "https://sparkpix.ai/api/free-hd-upscale";
const REFERER = "https://sparkpix.ai/aitools/free-hd-upscaler";
const UA =
  "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Mobile Safari/537.36";
const FILE_FIELDS = ["file", "image", "imageFile", "photo", "upload"];

function parseResolution(input: string) {
  const v = String(input).toLowerCase().replace(/\s+/g, "");
  if (["4k", "2", "2x"].includes(v)) return { resolution: "4K", scale: 2 };
  if (["6k", "3", "3x"].includes(v)) return { resolution: "6K", scale: 3 };
  if (["8k", "4", "4x"].includes(v)) return { resolution: "8K", scale: 4 };
  return { resolution: "4K", scale: 2 };
}

async function requestUpscale(
  blob: Blob,
  filename: string,
  resolution: string,
  scale: number,
  faceEnhance: boolean,
  field: string,
) {
  const form = new FormData();
  form.append(field, blob, filename);
  form.append("scale", String(scale));
  form.append("resolution", resolution);
  form.append("faceEnhance", String(faceEnhance));
  form.append("upscaleFactor", String(scale));
  form.append("targetResolution", resolution);
  form.append("face_enhance", String(faceEnhance));

  const res = await fetch(API, {
    method: "POST",
    headers: {
      accept: "*/*",
      origin: "https://sparkpix.ai",
      referer: REFERER,
      "user-agent": UA,
    },
    body: form,
  });

  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {}
  return { ok: res.ok, status: res.status, json, text };
}

export const upscaleImage = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => {
    if (!(data instanceof FormData)) throw new Error("Expected FormData");
    const file = data.get("file");
    if (!(file instanceof File)) throw new Error("Missing file");
    const resolution = (data.get("resolution") as string) || "4k";
    const faceEnhance = data.get("faceEnhance") === "true";
    return { file, resolution, faceEnhance };
  })
  .handler(async ({ data }) => {
    const { file, resolution: resInput, faceEnhance } = data;
    const { resolution, scale } = parseResolution(resInput);
    const ab = await file.arrayBuffer();
    const mime = file.type || "image/jpeg";
    const blob = new Blob([ab], { type: mime });
    const filename = file.name || "image.jpg";

    const attempts: Array<{ field: string; status: number }> = [];
    for (const field of FILE_FIELDS) {
      const result = await requestUpscale(
        blob,
        filename,
        resolution,
        scale,
        faceEnhance,
        field,
      );
      attempts.push({ field, status: result.status });
      const j = result.json;
      if (result.ok && j?.success && j?.resultUrl) {
        return {
          status: true as const,
          resultUrl: j.resultUrl as string,
          resolution,
          scale,
          faceEnhance,
          processingTime: j.processingTime ?? null,
        };
      }
      if (result.status !== 400) break;
    }
    return {
      status: false as const,
      message: "Gagal upscale. Coba gambar lain.",
      attempts,
    };
  });
