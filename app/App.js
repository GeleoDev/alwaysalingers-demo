/*
 * Estructura general y rutas, igual que App.js del sitio original.
 * Las pantallas se cargan recién cuando se visitan (import dinámico).
 */
import { html, h, lazy, lazyChildren as kids, Suspense } from './lib/runtime.js';
import { useLocation, ParamsContext, matchPath, Navigate } from './lib/router.js';
import Navbar from './components/Navbar/index.js';
import Footer from './components/Footer/index.js';
import RequireSession from './components/RequireSession.js';
import UniversalTracker from './components/UniversalTracker/index.js';
import ErrorBoundary from './components/ErrorBoundary/ErrorBoundary.js';
import LegalBanner from './components/LegalBanner/LegalBanner.js';
import LandingPage from './pages/LandingPage/LandingPage.js';
import { FEATURES } from './config/features.js';
import { AuthProvider } from './context/AuthContext.js';
import { CartProvider } from './context/CartContext.js';
import { NotificationProvider } from './context/NotificationContext.js';
import DemoBar from './demo/DemoBar.js';
import DemoPagoSimulado from './demo/DemoPagoSimulado.js';

const page = (p) => lazy(() => import(p));

const LoginPage = page('./pages/LoginPage/index.js');
const RegisterPage = page('./pages/RegisterPage/index.js');
const ForgotPasswordPage = page('./pages/ForgotPasswordPage/index.js');
const ResetPasswordPage = page('./pages/ResetPasswordPage/index.js');
const ChangePasswordPage = page('./pages/ChangePasswordPage/index.js');
const CoursesPage = page('./pages/CoursesPage/index.js');
const CoursesDetallePage = page('./pages/CoursesDetallePage/index.js');
const CursosBouticPage = page('./pages/CursosBouticPage/index.js');
const CursosBouticFundamentosPage = page('./pages/CursosBouticFundamentosPage/index.js');
const EventsPage = page('./pages/EventsPage/index.js');
const EventsDetallePage = page('./pages/EventsDetallePage/index.js');
const NewsletterPage = page('./pages/NewsletterPage/index.js');
const NewsletterDetallePage = page('./pages/NewsletterDetallePage/index.js');
const ShopPage = page('./pages/ShopPage/index.js');
const ShopAsesoriasPage = page('./pages/ShopAsesoriasPage/index.js');
const ItemsDetallePage = page('./pages/ItemsDetallePage/index.js');
const CartPage = page('./pages/CartPage/index.js');
const PaymentSuccessPage = page('./pages/PaymentSuccessPage/index.js');
const MyCoursesPage = page('./pages/MyCoursesPage/index.js');
const CourseCertificatePage = page('./pages/CourseCertificatePage/CourseCertificatePage.js');
const MyCourseContentPage = page('./pages/MyCourseContentPage/index.js');
const MyEventsPage = page('./pages/MyEventsPage/index.js');
const MyEventDetailPage = page('./pages/MyEventDetailPage/index.js');
const MyAsesoriasPage = page('./pages/MyAsesoriasPage/index.js');
const MyPurchasesPage = page('./pages/MyPurchasesPage/index.js');
const ClassPlayerPage = page('./pages/ClassPlayerPage/index.js');
const ExamPage = page('./pages/ExamPage/index.js');
const AdminDashboard = page('./pages/AdminDashboard/index.js');
const AdminCourses = page('./pages/AdminCourses/index.js');
const AdminCourseDetail = page('./pages/AdminCourseDetail/index.js');
const AdminUsuariosPage = page('./pages/AdminUsuariosPage/index.js');
const AdminRolesPage = page('./pages/AdminRolesPage/index.js');
const AdminEventosPage = page('./pages/AdminEventosPage/index.js');
const AdminEventosDetallePage = page('./pages/AdminEventosDetallePage/index.js');
const AdminItemsPage = page('./pages/AdminItemsPage/index.js');
const AdminItemDetallePage = page('./pages/AdminItemDetallePage/index.js');
const AdminAsesoriasPage = page('./pages/AdminAsesoriasPage/index.js');
const AdminAsesoriaDetallePage = page('./pages/AdminAsesoriaDetallePage/index.js');
const AdminProfesoresPage = page('./pages/AdminProfesoresPage/index.js');
const AdminProfesorDetallePage = page('./pages/AdminProfesorDetallePage/index.js');
const AdminProductsPage = page('./pages/AdminProductsPage/index.js');
const AdminBundlesPage = page('./pages/AdminBundlesPage/index.js');
const AdminNewsletterPage = page('./pages/AdminNewsletterPage/index.js');
const AdminNewsletterDetallePage = page('./pages/AdminNewsletterDetallePage/index.js');
const AdminMailingPage = page('./pages/AdminMailingPage/index.js');
const AdminPruebasPage = page('./pages/AdminPruebasPage/index.js');
const AdminOrdersPage = page('./pages/AdminOrdersPage/index.js');
const AdminReportsPage = page('./pages/AdminReportsPage/index.js');
const SolicitarTurnoPage = page('./pages/SolicitarTurnoPage/SolicitarTurnoPage.js');
const MisTurnosPage = page('./pages/MisTurnosPage/MisTurnosPage.js');
const MisRecetasPage = page('./pages/MisRecetasPage/MisRecetasPage.js');
const AdminRecetasPacientesPage = page('./pages/AdminRecetasPacientesPage/AdminRecetasPacientesPage.js');
const AdminRevisionEstudiosPage = page('./pages/AdminRevisionEstudiosPage/AdminRevisionEstudiosPage.js');
const Error401Page = page('./pages/Error401Page/index.js');
const Error403Page = page('./pages/Error403Page/index.js');
const TermsAndConditionsPage = page('./pages/TermsAndConditionsPage/TermsAndConditionsPage.js');
const PrivacyPolicyPage = page('./pages/PrivacyPolicyPage/PrivacyPolicyPage.js');
const CookiePolicyPage = page('./pages/CookiePolicyPage/CookiePolicyPage.js');
const ArrepentimientoPage = page('./pages/ArrepentimientoPage/ArrepentimientoPage.js');
const AyudaPage = page('./pages/AyudaPage/AyudaPage.js');
const NotFoundPage = page('./pages/NotFoundPage/NotFoundPage.js');
const AdminArrepentimientosPage = page('./pages/AdminArrepentimientosPage/AdminArrepentimientosPage.js');

const withSession = (Comp) => () => h(RequireSession, { children: kids(() => h(Comp, {})) });

const ROUTES = [
  ['/', LandingPage],
  ['/courses', CoursesPage],
  ['/courses/:id', CoursesDetallePage],
  ['/cursos-boutic/fundamentos-ortodoncia-hibrida-alineadores', CursosBouticFundamentosPage],
  ['/cursos-boutic', CursosBouticPage],
  ['/events', EventsPage],
  ['/events/:id', EventsDetallePage],
  ['/newsletters', NewsletterPage],
  ['/newsletters/:slug', NewsletterDetallePage],
  ['/shop', ShopPage],
  ['/shop/asesorias', ShopAsesoriasPage],
  ['/shop/:itemId', ItemsDetallePage],
  ['/cart', CartPage],
  ['/payment-success', PaymentSuccessPage],
  ['/my-courses', MyCoursesPage],
  ['/my-courses/:userId', MyCoursesPage],
  ['/my-courses/:courseId/certificate', CourseCertificatePage],
  ['/my-courses/:courseId/content', MyCourseContentPage],
  ['/my-courses/:courseId/class/:classId', ClassPlayerPage],
  ['/my-courses/:courseId/exam/:examId', ExamPage],
  ['/my-events', MyEventsPage],
  ['/my-events/:eventId', MyEventDetailPage],
  ['/my-asesorias', MyAsesoriasPage],
  ['/my-purchases', MyPurchasesPage],
  ['/turnos', withSession(SolicitarTurnoPage)],
  ['/mis-turnos', withSession(MisTurnosPage)],
  ['/mis-recetas', FEATURES.RECETAS ? withSession(MisRecetasPage) : () => h(Navigate, { to: '/mis-turnos', replace: true })],
  ['/login', LoginPage],
  ['/register', RegisterPage],
  ['/forgot-password', ForgotPasswordPage],
  ['/reset-password', ResetPasswordPage],
  ['/change-password', ChangePasswordPage],
  ['/terminos', TermsAndConditionsPage],
  ['/privacidad', PrivacyPolicyPage],
  ['/cookies', CookiePolicyPage],
  ['/arrepentimiento', ArrepentimientoPage],
  ['/ayuda', AyudaPage],
  ['/admin', AdminDashboard],
  ['/admin/dashboard', AdminDashboard],
  ['/admin/courses', AdminCourses],
  ['/admin/courses/:courseId', AdminCourseDetail],
  ['/admin/users', AdminUsuariosPage],
  ['/admin/roles', AdminRolesPage],
  ['/admin/events', AdminEventosPage],
  ['/admin/events/:eventId', AdminEventosDetallePage],
  ['/admin/items', AdminItemsPage],
  ['/admin/items/:itemId', AdminItemDetallePage],
  ['/admin/asesorias', AdminAsesoriasPage],
  ['/admin/asesorias/:asesoriaId', AdminAsesoriaDetallePage],
  ['/admin/profesores', AdminProfesoresPage],
  ['/admin/profesores/:profesorId', AdminProfesorDetallePage],
  ['/admin/products', AdminProductsPage],
  ['/admin/bundles', AdminBundlesPage],
  ['/admin/newsletters', AdminNewsletterPage],
  ['/admin/newsletters/:id', AdminNewsletterDetallePage],
  ['/admin/mailing', AdminMailingPage],
  ['/admin/pruebas', AdminPruebasPage],
  ['/admin/orders', AdminOrdersPage],
  ['/admin/reports', AdminReportsPage],
  ['/admin/arrepentimientos', AdminArrepentimientosPage],
  ['/admin/recetas-pacientes', AdminRecetasPacientesPage],
  ['/admin/recetas-pacientes/estudios/:code', FEATURES.RECETAS ? AdminRevisionEstudiosPage : () => h(Navigate, { to: '/admin/recetas-pacientes', replace: true })],
  ['/demo/pago-simulado', DemoPagoSimulado],
  ['/401', Error401Page],
  ['/403', Error403Page],
];

function matchRoute(pathname) {
  for (const [path, Comp] of ROUTES) {
    const m = matchPath(path, pathname);
    if (m) return { Comp, params: m.params, path };
  }
  return { Comp: NotFoundPage, params: {}, path: '*' };
}

const Cargando = () => html`<div style="min-height:60vh;display:grid;place-items:center;"><div class="spinner-border text-primary" role="status"><span class="visually-hidden">Cargando</span></div></div>`;

function AppContent() {
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith('/admin');
  const isErrorPage = location.pathname === '/401' || location.pathname === '/403';
  const { Comp, params, path } = matchRoute(location.pathname);

  return html`<div class="app-shell">${h(Navbar, {})}<main id="main-content">${h(ErrorBoundary, {
    resetKey: location.pathname,
    children: kids(() => h(Suspense, {
      fallback: kids(() => h(Cargando, {})),
      children: kids(() => h(ParamsContext.Provider, { value: params, children: kids(() => h(Comp, {}, `${path}`)) })),
    })),
  })}</main>${!isAdminRoute && !isErrorPage ? h(Footer, {}) : ''}${h(LegalBanner, {})}${h(UniversalTracker, {})}${h(DemoBar, {})}</div>`;
}

export default function App() {
  return h(AuthProvider, {
    children: kids(() => h(CartProvider, {
      children: kids(() => h(NotificationProvider, { children: kids(() => h(AppContent, {})) })),
    })),
  });
}
