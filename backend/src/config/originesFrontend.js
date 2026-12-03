// Source unique pour les origines autorisées par Express et Socket.IO.
function obtenirOriginesFrontend() {
  const originesConfigurees = (process.env.FRONTEND_URL || '')
    .split(',')
    .map(origine => origine.trim().replace(/\/$/, ''))
    .filter(Boolean);

  if (process.env.NODE_ENV === 'production') {
    return [...new Set(originesConfigurees)];
  }

  return [...new Set([
    ...originesConfigurees,
    'http://localhost:5173',
    'http://127.0.0.1:5173',
  ])];
}

module.exports = obtenirOriginesFrontend;
