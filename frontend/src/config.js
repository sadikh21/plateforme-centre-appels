import axios from 'axios';

export const API_URL = import.meta.env.VITE_API_URL || "";

// L’authentification utilise le cookie de session HttpOnly, jamais un JWT dans le stockage web.
axios.defaults.withCredentials = true;
axios.interceptors.request.use(config => {
  if (config.headers?.delete) config.headers.delete('Authorization');
  else if (config.headers) delete config.headers.Authorization;
  return config;
});
