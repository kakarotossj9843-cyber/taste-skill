// Cloudflare Worker: recibe fotos/videos y los guarda en un bucket R2.
// Bindings necesarios (wrangler.toml o panel):
//   R2 bucket  -> FILES
//   Variable   -> PUBLIC_BASE = URL pública del bucket (dominio r2.dev o dominio propio)
//   Variable   -> ALLOWED_ORIGIN = dominio donde está publicada la página (ej. https://ruvolt.pe)
//                 Solo para pruebas puede ser "*" (acepta cualquier origen); no lo dejes así en producción.

const MAX_FILE = 50 * 1024 * 1024; // 50 MB por archivo
const MAX_FILES = 10;

export default {
  async fetch(req, env) {
    const origin = req.headers.get("Origin") || "";
    const allowed = env.ALLOWED_ORIGIN === "*" || origin === env.ALLOWED_ORIGIN;
    const cors = {
      "Access-Control-Allow-Origin": env.ALLOWED_ORIGIN === "*" ? "*" : (allowed ? origin : env.ALLOWED_ORIGIN),
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    if (req.method !== "POST" || !allowed) return new Response("No permitido", { status: 403, headers: cors });

    const form = await req.formData();
    const files = form.getAll("files").filter((f) => f instanceof File);
    if (!files.length || files.length > MAX_FILES) {
      return Response.json({ error: "Número de archivos no válido" }, { status: 400, headers: cors });
    }

    const urls = [];
    for (const file of files) {
      const okType = file.type.startsWith("image/") || file.type.startsWith("video/");
      if (!okType || file.size > MAX_FILE) {
        return Response.json({ error: "Archivo no permitido" }, { status: 400, headers: cors });
      }
      const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80);
      const key = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}-${safe}`;
      await env.FILES.put(key, file.stream(), { httpMetadata: { contentType: file.type } });
      urls.push(`${env.PUBLIC_BASE}/${key}`);
    }
    return Response.json({ urls }, { headers: cors });
  },
};
