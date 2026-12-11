// Botón "Actualizar ahora": dispara el flujo de GitHub Actions que trae los datos de Windsor.ai.
// Variable en Vercel: GITHUB_TOKEN (token con permiso Actions: lectura y escritura).
// El repositorio se detecta solo; si no, define GITHUB_REPO ("tu-usuario/tu-repo").
const REPO = process.env.GITHUB_REPO || `${process.env.VERCEL_GIT_REPO_OWNER}/${process.env.VERCEL_GIT_REPO_SLUG}`;
const WF = "actualizar.yml";

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "Método no permitido" });
  // Evita que otra página dispare la actualización en tu nombre.
  const origin = req.headers.origin;
  if (origin && new URL(origin).host !== req.headers.host) return res.status(403).json({ error: "Origen no permitido" });
  const token = process.env.GITHUB_TOKEN;
  if (!token) return res.status(503).json({ error: "Falta configurar GITHUB_TOKEN en Vercel" });

  const gh = (path, opt = {}) => fetch("https://api.github.com/repos/" + REPO + path, {
    ...opt,
    headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "cuadro-de-mando" },
  });
  try {
    const q = await gh("/actions/workflows/" + WF + "/runs?per_page=5");
    if (q.ok) {
      const j = await q.json();
      if ((j.workflow_runs || []).some((r) => r.status === "in_progress" || r.status === "queued"))
        return res.status(202).json({ ok: true, yaEnCurso: true });
    }
    const r = await gh("/actions/workflows/" + WF + "/dispatches", { method: "POST", body: JSON.stringify({ ref: "main" }) });
    if (r.status === 204) return res.status(200).json({ ok: true });
    return res.status(502).json({ error: "GitHub respondió " + r.status });
  } catch (e) {
    return res.status(502).json({ error: "No se pudo contactar a GitHub" });
  }
};
