import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import { categoriesRouter } from './routes/categories.js';
import { productsRouter } from './routes/products.js';
import { ordersRouter } from './routes/orders.js';

const app = express();
app.disable('x-powered-by');

app.use(cors({
  origin: config.corsOrigins,
  methods: ['GET', 'POST', 'DELETE'],
  allowedHeaders: ['Content-Type', 'X-Api-Key'],
}));
app.use(express.json());

app.use((req, res, next) => {
  const started = performance.now();
  res.on('finish', () => {
    console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${Math.round(performance.now() - started)} мс`);
  });
  next();
});

app.use('/api/categories', categoriesRouter);
app.use('/api/products', productsRouter);
app.use('/api/orders', ordersRouter);

app.use((req, res) => {
  res.status(404).json({ error: 'маршрут не найден' });
});

app.use((error, req, res, next) => {
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'тело запроса не является json' });
  }
  console.error(error);
  res.status(500).json({ error: 'внутренняя ошибка сервера' });
});

app.listen(config.port, () => {
  console.log(`сервер запущен: http://localhost:${config.port}`);
  console.log(`разрешенные источники cors: ${config.corsOrigins.join(', ')}`);
});
