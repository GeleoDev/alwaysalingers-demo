import { html as __html, attr as __attr, on as __on, ref as __ref } from '../../lib/runtime.js';
import { ENV } from '../../lib/env.js';
import { hardNavigate } from '../../lib/router.js';
import { useEffect, useMemo, useRef, useState } from '../../lib/runtime.js';
import { useNavigate } from '../../lib/router.js';
import { useAuth } from '../../context/AuthContext.js';
import { useCart } from '../../context/CartContext.js';
import { hasPermission, PERMISSION_IDS, PERMISSION_NAMES } from '../../utils/permissions.js';
import { log } from '../../utils/logger.js';
const logoImg = 'assets/rework/logo.png';

import { FEATURES } from '../../config/features.js';

const NAVIGATION_LINKS = [
  { label: 'Cursos', href: '/courses' },
  /* Eventos oculto temporalmente — restaurar: { label: 'Eventos', href: '/events' }, */
  /* Cursos Boutic oculto en navbar — restaurar: { label: 'Cursos Boutic', href: '/cursos-boutic' }, */
  { label: 'Tienda', href: '/shop' },
  { label: 'Asesorías', href: '/shop/asesorias' },
  { label: 'Noticias', href: '/newsletters' },
  { label: 'Turnos', href: '/turnos' },
];

const ACCOUNT_LINKS = [
  /* "Mis Recetas" está suspendida: se muestra solo con FEATURES.RECETAS */
  {
    label: 'Cambiar contraseña',
    href: '/change-password',
    icon: 'fas fa-key',
  },
  {
    label: 'Mis Cursos',
    href: '/my-courses',
    icon: 'fas fa-graduation-cap',
  },
  {
    label: 'Mis Eventos',
    href: '/my-events',
    icon: 'fas fa-calendar-alt',
  },
  {
    label: 'Mis Asesorías',
    href: '/my-asesorias',
    icon: 'fas fa-comments',
  },
  {
    label: 'Mis Compras',
    href: '/my-purchases',
    icon: 'fas fa-shopping-bag',
  },
  {
    label: 'Mis Turnos',
    href: '/mis-turnos',
    icon: 'fas fa-calendar-check',
    badge: 'Nuevo',
    badgeTone: 'sky',
  },
  ...(FEATURES.RECETAS ? [{
    label: 'Mis Recetas',
    href: '/mis-recetas',
    icon: 'fas fa-file-prescription',
  }] : []),
];

const ADMIN_LINK = {
  label: 'Panel Administrativo',
  href: '/admin',
  icon: 'fas fa-cog',
};

const formatCartCount = (count) => {
  if (!Number.isFinite(count) || count <= 0) return 0;
  return count > 99 ? '99+' : count;
};

const Navbar = () => {
  const { isAuthenticated, user, permissions, permissionIds, logout } = useAuth();
  const { cartCount } = useCart();
  const navigate = useNavigate();

  const [isMobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isDropdownOpen, setDropdownOpen] = useState(false);
  const [isScrolled, setScrolled] = useState(false);

  const userMenuRef = useRef(null);

  const displayName = useMemo(() => {
    if (!user?.name) {
      return 'Usuario';
    }
    return user.name.length > 18 ? user.name.split(' ')[0] : user.name;
  }, [user]);

  const hasAdminAccess = useMemo(() => {
    if (!user) return false;
    
    // Verificar permiso VerBotonPanel por ID (EXCLUSIVAMENTE por ID)
    // Este permiso permite ver el botón en la barra de navegación para acceder al panel administrativo
    const hasAccess =
      hasPermission(user, PERMISSION_IDS.VER_BOTON_PANEL) ||
      hasPermission(user, PERMISSION_IDS.TESTER);
    
    // Debug logging (solo en desarrollo)
    if ('production' === 'development' && user) {
      log('[Navbar] Admin Access Check:', {
        user,
        permissionIds: user?.permissionIds,
        permissions: user?.permissions,
        hasAccess,
        userRole: user?.role || user?.rol,
        willShow: hasAccess,
        requiredPermission: PERMISSION_IDS.VER_BOTON_PANEL,
      });
    }
    
    return hasAccess;
  }, [user]);

  const toggleMobileMenu = () => setMobileMenuOpen((prev) => !prev);
  const closeMobileMenu = () => setMobileMenuOpen(false);

  const toggleDropdown = () => setDropdownOpen((prev) => !prev);
  const closeDropdown = () => setDropdownOpen(false);

  const handleLogout = () => {
    logout({ redirectTo: '/', shouldRedirect: true });
  };

  const handleNavLinkClick = (href) => {
    if (!href) return;
    closeMobileMenu();
    const isExternalPath = href.startsWith('http') || href.startsWith('pages/');
    if (isExternalPath) {
      hardNavigate(href);
      return;
    }
    navigate(href);
  };

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        userMenuRef.current &&
        !userMenuRef.current.contains(event.target)
      ) {
        closeDropdown();
      }
    };

    document.addEventListener('click', handleOutsideClick);
    return () => {
      document.removeEventListener('click', handleOutsideClick);
    };
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 16);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 1024) {
        closeMobileMenu();
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return (
    __html`<header><nav${__attr("class", `dp-navbar ${isScrolled ? 'dp-navbar--scrolled' : ''}`)}><div class="dp-navbar-container"><a href="#/" class="dp-navbar-logo dp-navbar-logo--img" aria-label="Always Aligners, inicio"${__on("click", (event) => {
              event.preventDefault();
              handleNavLinkClick('/');
            })}><img${__attr("src", logoImg)} alt="Always Aligners"></a><button type="button"${__attr("class", `dp-mobile-menu-btn ${isMobileMenuOpen ? 'active' : ''}`)}${__attr("aria-expanded", isMobileMenuOpen)}${__on("click", toggleMobileMenu)} aria-label="Abrir menú de navegación"><i class="fas fa-bars" aria-hidden="true"></i></button><ul${__attr("class", `dp-navbar-nav ${isMobileMenuOpen ? 'active' : ''}`)}>${NAVIGATION_LINKS.map((link) => (
              __html`<li${__attr("data-key", link.label)} class="dp-navbar-item"><a${__attr("href", link.href)} class="dp-navbar-link"${__on("click", (event) => {
                    event.preventDefault();
                    handleNavLinkClick(link.href);
                  })}>${link.label}</a></li>`
            ))}</ul><div class="dp-navbar-actions"><a href="#/cart" class="dp-cart-icon" title="Carrito"${__on("click", (event) => {
                event.preventDefault();
                handleNavLinkClick('/cart');
              })}><i class="fas fa-shopping-cart" aria-hidden="true"></i><span class="dp-cart-badge"${__attr("aria-label", `${cartCount} elementos en el carrito`)}>${formatCartCount(cartCount)}</span></a>${!isAuthenticated ? (
              __html`<a href="#/login" class="btn btn-outline btn-ingresar"${__on("click", (event) => {
                  event.preventDefault();
                  handleNavLinkClick('/login');
                })}><i class="fas fa-sign-in-alt" aria-hidden="true"></i>Ingresar</a>`
            ) : (
              __html`<div class="dp-user-menu"${__ref(userMenuRef)}><button type="button"${__attr("class", `dp-user-btn ${isDropdownOpen ? 'active' : ''}`)}${__on("click", (event) => {
                    event.stopPropagation();
                    toggleDropdown();
                  })}${__attr("aria-expanded", isDropdownOpen)}><i class="fas fa-user" aria-hidden="true"></i><span class="dp-user-name">${displayName}</span><i class="fas fa-chevron-down dp-user-chevron" aria-hidden="true"></i></button><div${__attr("class", `dp-user-dropdown ${isDropdownOpen ? 'active' : ''}`)}><div class="dp-user-dropdown-header"><div class="dp-user-dropdown-name">${user?.name || 'Usuario'}</div>${user?.email ? (
                      __html`<div class="dp-user-dropdown-email">${user.email}</div>`
                    ) : null}</div><ul class="dp-user-dropdown-menu">${ACCOUNT_LINKS.map((link) => (
                      __html`<li${__attr("data-key", link.label)} class="dp-user-dropdown-item"><a${__attr("href", link.href)} class="dp-user-dropdown-link"${__on("click", (event) => {
                            event.preventDefault();
                            closeDropdown();
                            handleNavLinkClick(link.href);
                          })}><i${__attr("class", link.icon)} aria-hidden="true"></i>${link.label}${link.badge ? (
                            __html`<span${__attr("class", `dp-user-dropdown-badge dp-user-dropdown-badge--${link.badgeTone || 'sky'}`)}>${link.badge}</span>`
                          ) : null}</a></li>`
                    ))}${hasAdminAccess ? (
                      __html`<li class="dp-user-dropdown-item"><a${__attr("href", ADMIN_LINK.href)} class="dp-user-dropdown-link admin-panel"${__on("click", (event) => {
                            event.preventDefault();
                            closeDropdown();
                            handleNavLinkClick(ADMIN_LINK.href);
                          })}><i${__attr("class", ADMIN_LINK.icon)} aria-hidden="true"></i>${ADMIN_LINK.label}</a></li>`
                    ) : null}<li class="dp-user-dropdown-item"><div class="dp-user-dropdown-divider"></div></li><li class="dp-user-dropdown-item"><button type="button" class="dp-user-dropdown-link logout"${__on("click", () => {
                          closeDropdown();
                          handleLogout();
                        })}><i class="fas fa-sign-out-alt" aria-hidden="true"></i>Cerrar Sesión</button></li></ul></div></div>`
            )}</div></div></nav></header>`
  );
};

export default Navbar;

