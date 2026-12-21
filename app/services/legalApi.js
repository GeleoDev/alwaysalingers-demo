import { buildApiUrl } from '../config/apiConfig.js';

async function request(path, body) {
  let res;
  try {
    res = await fetch(buildApiUrl(`/api/legal${path}`), body === undefined ? {} : {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('No pudimos conectarnos. Revisá tu conexión e intentá de nuevo.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(res.status === 429 ? 'Hiciste muchos intentos seguidos. Esperá unos minutos.' : data.error || 'No se pudo completar la operación.');
  }
  return data;
}

export const legalApi = {
  estado: () => request('/estado'),
  aceptar: (version) => request('/aceptar', { version }),
  arrepentirse: (datos) => request('/arrepentimiento', datos),
  arrepentimientos: () => request('/admin/arrepentimientos'),
  resolver: (id) => request(`/admin/arrepentimientos/${id}/resolver`, {}),
};
