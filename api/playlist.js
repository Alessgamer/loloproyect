export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).send("Method not allowed");
  }

  try {
    const upstream = await fetch("http://108.175.13.7/playlist.m3u", {
      method: "GET",
      headers: {
        "Accept": "*/*",
        "User-Agent": "LoloIPTV/1.0"
      },
      cache: "no-store",
      redirect: "follow"
    });

    const body = await upstream.text();
    res.setHeader("Cache-Control", "no-store, max-age=0");
    res.setHeader("Content-Type", upstream.headers.get("content-type") || "application/vnd.apple.mpegurl; charset=utf-8");
    res.setHeader("Access-Control-Allow-Origin", "*");

    if (!upstream.ok) {
      return res.status(upstream.status).send(`El servidor de la lista respondió HTTP ${upstream.status}`);
    }

    if (!body.includes("#EXTINF") && !body.includes("#EXTM3U")) {
      return res.status(502).send("El servidor respondió, pero no entregó una lista M3U válida.");
    }

    return res.status(200).send(body);
  } catch (error) {
    return res.status(502).send("No se pudo conectar con el servidor de la lista.");
  }
}
