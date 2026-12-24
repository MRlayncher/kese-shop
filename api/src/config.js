export const config = {
  port: Number(process.env.PORT) || 3000,
  dbFile: process.env.DB_FILE ?? 'data/kese.db',
  apiKey: process.env.API_KEY,
  corsOrigins: (process.env.CORS_ORIGINS ?? '').split(',').map((origin) => origin.trim()).filter(Boolean),
};
