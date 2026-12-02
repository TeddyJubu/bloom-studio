export async function prepareFalInput(model, input, key, request = fetch) {
  if (model !== "bria/increase-resolution" || typeof input.image_url !== "string" || !input.image_url.startsWith("data:")) return input
  const match = /^data:(image\/(?:png|jpeg));base64,([A-Za-z0-9+/=]+)$/.exec(input.image_url)
  if (!match) throw Error("Couldn't upload the image: expected a PNG or JPEG.")
  try {
    const init = await request("https://rest.alpha.fal.ai/storage/upload/initiate?storage_type=fal-cdn-v3", {
      method: "POST",
      headers: { Authorization: `Key ${key}`, "Content-Type": "application/json", "X-Fal-Object-Lifecycle": JSON.stringify({ expiration_duration_seconds: 3600 }) },
      body: JSON.stringify({ content_type: match[1], file_name: match[1] === "image/png" ? "upscale.png" : "upscale.jpg" }),
      signal: AbortSignal.timeout(60_000),
    })
    if (!init.ok) throw Error("upload initiation failed")
    const { upload_url, file_url } = await init.json()
    if (![upload_url, file_url].every((url) => typeof url === "string" && url.startsWith("https://"))) throw Error("invalid upload response")
    const uploaded = await request(upload_url, {
      method: "PUT", headers: { "Content-Type": match[1] },
      body: Uint8Array.from(atob(match[2]), (c) => c.charCodeAt(0)),
      signal: AbortSignal.timeout(60_000),
    })
    if (!uploaded.ok) throw Error("upload failed")
    return { ...input, image_url: file_url }
  } catch {
    throw Error("Couldn't upload the image to fal.ai. No upscale was requested.")
  }
}
