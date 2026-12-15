// Limitador de requisições em memória.
//
// A chave usa o desenho da rota ("/api/invites/:code"), não o caminho real. Com o caminho real, quem
// troca o código a cada tentativa cai num balde novo e o limite nunca vale em rotas com parâmetro.
export function createRateLimit({ windowMs, max, perUser = false }, now = () => Date.now()) {
  const buckets = new Map();
  return (req, res, next) => {
    const time = now();
    const route = `${req.baseUrl || ""}${req.route?.path ?? req.path}`;
    const who = perUser && req.user?._id ? `u:${req.user._id}` : `ip:${req.ip}`;
    const key = `${who}:${req.method}:${route}`;
    const bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= time) buckets.set(key, { count: 1, resetAt: time + windowMs });
    else {
      bucket.count += 1;
      if (bucket.count > max) {
        res.set("Retry-After", String(Math.ceil((bucket.resetAt - time) / 1000)));
        return res.status(429).json({ message: "Muitas tentativas. Aguarde alguns minutos e tente novamente." });
      }
    }
    if (buckets.size > 5000) for (const [bucketKey, value] of buckets) if (value.resetAt <= time) buckets.delete(bucketKey);
    next();
  };
}
