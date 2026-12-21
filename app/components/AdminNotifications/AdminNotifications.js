import { html as __html, h as __h, lazyChildren as __lazy } from '../../lib/runtime.js';
import { createContext, useCallback, useContext, useMemo, useState } from '../../lib/runtime.js';
import { PropTypes as PropTypes } from '../../lib/vendor.js';
import { Toast, ToastContainer } from '../../lib/rb.js';


const AdminNotificationsContext = createContext(null);

export const AdminNotificationsProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const notify = useCallback((toast) => {
    const id = `admin-toast-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setToasts((current) => [
      ...current,
      {
        id,
        title: toast.title ?? 'Notificación',
        message: toast.message ?? '',
        variant: toast.variant ?? 'info',
        autohide: toast.autohide ?? true,
        delay: toast.delay ?? 4000,
      },
    ]);
    return id;
  }, []);

  const contextValue = useMemo(
    () => ({
      notify,
      remove: removeToast,
    }),
    [notify, removeToast],
  );

  return (
    __h(AdminNotificationsContext.Provider, {value: contextValue, children: __lazy(() => __html`${children}${__h(ToastContainer, {className: "admin-toast-container position-fixed top-0 end-0 p-3", position: "top-end", children: __lazy(() => __html`${toasts.map((toast) => (
          __h(Toast, {onClose: () => removeToast(toast.id), autohide: toast.autohide, delay: toast.delay, className: `admin-toast admin-toast-${toast.variant}`, children: __lazy(() => __html`${__h(Toast.Header, {closeButton: true, children: __lazy(() => __html`<strong class="me-auto">${toast.title}</strong>`)})}${__h(Toast.Body, {children: __lazy(() => __html`${toast.message}`)})}`)}, toast.id)
        ))}`)})}`)})
  );
};

AdminNotificationsProvider.propTypes = {
  children: PropTypes.node.isRequired,
};

export const useAdminNotifications = () => {
  const context = useContext(AdminNotificationsContext);
  if (!context) {
    throw new Error('useAdminNotifications must be used within an AdminNotificationsProvider');
  }
  return context;
};

