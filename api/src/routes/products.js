import { Router } from 'express';
import { db } from '../db.js';
import { requireApiKey } from '../auth.js';
import { isPositiveInt, isText, validateId } from '../validation.js';

export const productsRouter = Router();
productsRouter.param('id', validateId);

const selectProduct = `
  SELECT p.id, p.name, p.region, p.notes, p.description, p.price, p.weight_grams AS weightGrams,
         p.in_stock AS inStock, c.id AS categoryId, c.slug AS categorySlug, c.name AS category, p.created_at AS createdAt
  FROM products p
  JOIN categories c ON c.id = p.category_id`;

const toProduct = (row) => ({ ...row, inStock: row.inStock === 1 });

function findProduct(id) {
  const row = db.prepare(`${selectProduct} WHERE p.id = ?`).get(id);
  return row && toProduct(row);
}

productsRouter.get('/', (req, res) => {
  const { category } = req.query;
  const rows = category
    ? db.prepare(`${selectProduct} WHERE c.slug = ? ORDER BY p.id`).all(category)
    : db.prepare(`${selectProduct} ORDER BY p.id`).all();
  res.json(rows.map(toProduct));
});

productsRouter.get('/:id', (req, res) => {
  const product = findProduct(req.id);
  if (!product) return res.status(404).json({ error: 'товар не найден' });
  res.json(product);
});

productsRouter.post('/', requireApiKey, (req, res) => {
  const { categoryId, name, region = null, notes = null, description = null, price, weightGrams = null, inStock = true } = req.body ?? {};

  const errors = [];
  if (!isPositiveInt(categoryId)) errors.push('categoryId: целое число больше 0');
  if (!isText(name, 2)) errors.push('name: строка от 2 символов');
  if (!isPositiveInt(price)) errors.push('price: целое число больше 0');
  if (weightGrams !== null && !isPositiveInt(weightGrams)) errors.push('weightGrams: целое число больше 0');
  if (typeof inStock !== 'boolean') errors.push('inStock: true или false');
  if (errors.length) return res.status(400).json({ error: 'неверные данные', details: errors });

  if (!db.prepare('SELECT 1 FROM categories WHERE id = ?').get(categoryId)) {
    return res.status(400).json({ error: 'категория не найдена' });
  }

  const { lastInsertRowid } = db.prepare(`
    INSERT INTO products (category_id, name, region, notes, description, price, weight_grams, in_stock)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(categoryId, name.trim(), region, notes, description, price, weightGrams, inStock ? 1 : 0);

  res.status(201).location(`/api/products/${lastInsertRowid}`).json(findProduct(lastInsertRowid));
});

productsRouter.delete('/:id', requireApiKey, (req, res) => {
  if (db.prepare('SELECT 1 FROM order_items WHERE product_id = ?').get(req.id)) {
    return res.status(409).json({ error: 'товар есть в заказах, удалить нельзя' });
  }
  const { changes } = db.prepare('DELETE FROM products WHERE id = ?').run(req.id);
  if (!changes) return res.status(404).json({ error: 'товар не найден' });
  res.status(204).end();
});
