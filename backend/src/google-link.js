// Vínculo do Google com uma conta que já existe pelo mesmo e-mail.
//
// Risco fechado aqui ("pré-sequestro de conta"): alguém cria uma conta com o e-mail da vítima e uma
// senha própria, sem nunca confirmar o e-mail. Quando a vítima entra depois com o Google, a conta
// passaria a ser dela, mas a senha do atacante continuaria valendo. Se a conta tem senha e o e-mail
// nunca foi confirmado, a senha é removida no vínculo e as sessões antigas deixam de valer.
export function linkGoogleAccount(user, googleSub, now = new Date()) {
  const passwordRemoved = !user.googleId && !user.emailVerified && Boolean(user.passwordHash);
  if (passwordRemoved) {
    user.passwordHash = undefined;
    user.passwordChangedAt = now;
    user.passwordVersion = Number(user.passwordVersion || 0) + 1;
    user.passwordResetTokenHash = undefined;
    user.passwordResetExpiresAt = undefined;
  }
  if (!user.googleId) user.googleId = googleSub;
  user.emailVerified = true;
  return { passwordRemoved };
}
