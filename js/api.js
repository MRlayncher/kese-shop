const LOCAL_HOSTS = ['localhost', '127.0.0.1'];
const API_URL = LOCAL_HOSTS.includes(location.hostname)
  ? 'http://localhost:3000/api'
  : 'https://kese-tea-api.onrender.com/api';

// the free Render instance sleeps and needs up to a minute to wake up
const TIMEOUT_MS = 90_000;

export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.status = status;
  }
}

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(API_URL + path, {
      ...options,
      headers: options.body ? { 'Content-Type': 'application/json' } : undefined,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    throw new ApiError(error.name === 'TimeoutError'
      ? 'Сервер не ответил вовремя, попробуйте еще раз'
      : 'Нет связи с сервером. Проверьте интернет и попробуйте еще раз');
  }

  const body = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    const message = response.status >= 500
      ? 'На сервере что-то сломалось, попробуйте позже'
      : body?.error ?? 'Не удалось выполнить запрос';
    throw new ApiError(message, response.status);
  }
  return body;
}

export const getCategories = () => request('/categories');
export const getProducts = () => request('/products');
export const getProduct = (id) => request(`/products/${id}`);
export const createOrder = (order) => request('/orders', { method: 'POST', body: JSON.stringify(order) });
