/*
 * Demo: no hay servidor. Las llamadas a ./api/... las responde el servidor simulado (app/mock),
 * y las imágenes subidas se sirven desde ./uploads/ dentro de la misma carpeta.
 */
export const getApiBaseUrl = () => '.';

export const buildApiUrl = (endpoint = '/') => {
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  return `.${cleanEndpoint}`;
};

export const buildAssetUrl = (resourcePath = '') => {
  if (!resourcePath) return '';
  if (/^(https?:|data:|blob:)/i.test(resourcePath)) return resourcePath;
  if (resourcePath.startsWith('assets/')) return resourcePath;
  return resourcePath.startsWith('/') ? `.${resourcePath}` : `./${resourcePath}`;
};
