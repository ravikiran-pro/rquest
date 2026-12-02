import { message } from 'antd';

/** Stable keys so auth toasts replace instead of stacking. */
export const AUTH_TOAST_KEY = 'rquest-auth-feedback';
export const AUTH_LOADER_KEY = 'rquest-auth-loader';

/** Hide any in-flight auth loader toast. */
export function clearAuthLoader() {
  message.destroy(AUTH_LOADER_KEY);
}

/** Show a single auth loading toast (replaces prior loader). */
export function showAuthLoader(content) {
  message.loading({
    content,
    key: AUTH_LOADER_KEY,
    duration: 0,
  });
}

/**
 * One success toast for auth. Clears the loader and uses a fixed key
 * so a double-submit cannot stack two "Welcome back" messages.
 */
export function showAuthSuccess(content) {
  clearAuthLoader();
  message.success({
    content,
    key: AUTH_TOAST_KEY,
    duration: 3,
  });
}

export function showAuthError(content) {
  clearAuthLoader();
  message.error({
    content,
    key: AUTH_TOAST_KEY,
    duration: 4,
  });
}

export function showAuthInfo(content) {
  clearAuthLoader();
  message.info({
    content,
    key: AUTH_TOAST_KEY,
    duration: 3,
  });
}
