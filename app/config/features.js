import { ENV } from '../lib/env.js';
/**
 * Funciones que se pueden prender o apagar sin tocar las pantallas.
 * RECETAS: suspendida por ahora. Para reactivarla: REACT_APP_SALUD_RECETAS=true acá
 * y SALUD_RECETAS_ENABLED=true en el server.
 */
export const FEATURES = {
  RECETAS: ENV.REACT_APP_SALUD_RECETAS === 'true',
};
