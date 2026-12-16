// Faz e-mail que não existe (ou conta só do Google) se comportar como conta com senha no login:
// 5 erros seguidos viram o mesmo bloqueio de 15 minutos. Sem isso, o bloqueio só aparecia para
// contas reais e dava para descobrir quais e-mails têm cadastro.
export function createLoginGuard({ max = 5, windowMs = 15 * 60 * 1000 } = {}, now = () => Date.now()) {
  const entries = new Map();
  const key = (email) => String(email || "").toLowerCase();
  return {
    isLocked(email) {
      const entry = entries.get(key(email));
      return Boolean(entry && entry.lockedUntil > now());
    },
    fail(email) {
      const time = now();
      const id = key(email);
      const entry = entries.get(id);
      if (!entry || (entry.lockedUntil <= time && entry.resetAt <= time)) entries.set(id, { count: 1, resetAt: time + windowMs, lockedUntil: 0 });
      else {
        entry.count += 1;
        if (entry.count >= max) { entry.lockedUntil = time + windowMs; entry.count = 0; entry.resetAt = entry.lockedUntil; }
      }
      if (entries.size > 5000) for (const [id2, value] of entries) if (value.resetAt <= time && value.lockedUntil <= time) entries.delete(id2);
    },
  };
}
