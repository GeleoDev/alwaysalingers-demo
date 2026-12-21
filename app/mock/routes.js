/* Todas las rutas del servidor simulado. Lo que no está acá y es GET se responde con datos grabados (seed.fixtures). */
import auth from './handlers/auth.js';
import learning from './handlers/learning.js';
import checkout from './handlers/checkout.js';
import misc from './handlers/misc.js';
import salud from './handlers/salud.js';
import adminCourses from './handlers/adminCourses.js';
import adminEvents from './handlers/adminEvents.js';
import adminItems from './handlers/adminItems.js';
import products from './handlers/products.js';
import adminContent from './handlers/adminContent.js';
import adminUsers from './handlers/adminUsers.js';
import adminMailer from './handlers/adminMailer.js';

const groups = [auth, learning, checkout, misc, salud, adminCourses, adminEvents, adminItems, products, adminContent, adminUsers, adminMailer];

export const routes = groups.flat().map(([method, path, handler]) => ({ method, path, handler }));
