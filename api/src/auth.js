import { config } from './config.js';

export function requireApiKey(req, res, next) {
  if (!config.apiKey || req.get('X-Api-Key') !== config.apiKey) {
    return res.status(401).json({ error: 'нужен верный ключ api' });
  }
  next();
}
