export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).end("Method not allowed");
  }

  const file = String(req.query.file || "");
  if (!/^[a-z0-9._-]+\.(?:png|jpe?g|webp)$/i.test(file)) {
    return res.status(400).end("Invalid logo");
  }

  try {
    const upstream = await fetch(`http://108.175.13.7/logo/${encodeURIComponent(file)}`, {
      headers: { "Accept": "image/avif,image/webp,image/png,image/jpeg,*/*", "User-Agent": "LoloIPTV/1.0" },
      cache: "force-cache"
    });
    if (!upstream.ok) return res.status(upstream.status).end("Logo unavailable");

    const contentType = upstream.headers.get("content-type") || "image/png";
    if (!contentType.startsWith("image/")) return res.status(502).end("Invalid image response");

    const image = Buffer.from(await upstream.arrayBuffer());
    res.setHeader("Content-Type", contentType);
    res.setHeader("Cache-Control", "public, max-age=86400, stale-while-revalidate=604800");
    return res.status(200).send(image);
  } catch {
    return res.status(502).end("Could not load logo");
  }
}
