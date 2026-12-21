/*
 * En el sitio real esto agregaba cookies y el token CSRF a cada llamada.
 * En la demo, installApiFetch conecta fetch con el servidor simulado guardado en el navegador.
 */
import { installMockServer } from '../mock/server.js';

let csrfToken = null;

export function setCsrfToken(token) {
  csrfToken = token || null;
}

export function getCsrfToken() {
  return csrfToken;
}

export function installApiFetch() {
  installMockServer();
}
