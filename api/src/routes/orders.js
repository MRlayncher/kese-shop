import { Router } from 'express';
import { db, transaction } from '../db.js';
import { requireApiKey } from '../auth.js';
import { isPositiveInt, isText, validateId } from '../validation.js';

export const ordersRouter = Router();
ordersRouter.param('id', validateId);

const DELIVERY_COST = { courier: 1200, pickup: 0, post: 1500 };

function findOrder(id) {
  const order = db.prepare(`
    SELECT id, customer_name AS customerName, phone, delivery, address,
           delivery_cost AS deliveryCost, created_at AS createdAt
    FROM orders WHERE id = ?`
  ).get(id);
  if (!order) return undefined;

  const items = db.prepare(`
    SELECT i.product_id AS productId, p.name, i.quantity, i.price, i.quantity * i.price AS sum
    FROM order_items i
    JOIN products p ON p.id = i.product_id
    WHERE i.order_id = ?
    ORDER BY p.name`
  ).all(id);

  const total = items.reduce((acc, item) => acc + item.sum, order.deliveryCost);
  return { ...order, items, total };
}

function validateOrder(body) {
  const { customerName, phone, delivery, address, items } = body ?? {};
  const errors = [];
  if (!isText(customerName, 2)) errors.push('customerName: строка от 2 символов');
  if (typeof phone !== 'string' || phone.replace(/\D/g, '').length !== 11) errors.push('phone: 11 цифр');
  if (!(delivery in DELIVERY_COST)) errors.push('delivery: courier, pickup или post');
  if (delivery !== 'pickup' && !isText(address, 5)) errors.push('address: обязателен, от 5 символов');
  if (!Array.isArray(items) || !items.length) {
    errors.push('items: непустой массив');
  } else if (!items.every((item) => isPositiveInt(item?.productId) && isPositiveInt(item?.quantity) && item.quantity <= 20)) {
    errors.push('items: productId и quantity от 1 до 20');
  } else if (new Set(items.map((item) => item.productId)).size !== items.length) {
    errors.push('items: товары не должны повторяться');
  }
  return errors;
}

ordersRouter.get('/', (req, res) => {
  res.json(db.prepare(`
    SELECT o.id, o.customer_name AS customerName, o.delivery, o.created_at AS createdAt,
           SUM(i.quantity) AS items, SUM(i.quantity * i.price) + o.delivery_cost AS total
    FROM orders o
    JOIN order_items i ON i.order_id = o.id
    GROUP BY o.id
    ORDER BY o.id`
  ).all());
});

ordersRouter.get('/:id', (req, res) => {
  const order = findOrder(req.id);
  if (!order) return res.status(404).json({ error: 'заказ не найден' });
  res.json(order);
});

ordersRouter.post('/', (req, res) => {
  const errors = validateOrder(req.body);
  if (errors.length) return res.status(400).json({ error: 'неверные данные', details: errors });

  const { customerName, phone, delivery, address = null, items } = req.body;
  const findPrice = db.prepare('SELECT price FROM products WHERE id = ? AND in_stock = 1');
  const prices = items.map((item) => findPrice.get(item.productId)?.price);
  const missing = items.filter((item, index) => prices[index] === undefined).map((item) => item.productId);
  if (missing.length) return res.status(400).json({ error: 'товаров нет в наличии', details: missing });

  const orderId = transaction(() => {
    const { lastInsertRowid } = db.prepare(`
      INSERT INTO orders (customer_name, phone, delivery, address, delivery_cost)
      VALUES (?, ?, ?, ?, ?)`
    ).run(customerName.trim(), phone, delivery, delivery === 'pickup' ? null : address, DELIVERY_COST[delivery]);

    const insertItem = db.prepare('INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?, ?, ?, ?)');
    items.forEach((item, index) => insertItem.run(lastInsertRowid, item.productId, item.quantity, prices[index]));
    return lastInsertRowid;
  });

  res.status(201).location(`/api/orders/${orderId}`).json(findOrder(orderId));
});

ordersRouter.delete('/:id', requireApiKey, (req, res) => {
  const { changes } = db.prepare('DELETE FROM orders WHERE id = ?').run(req.id);
  if (!changes) return res.status(404).json({ error: 'заказ не найден' });
  res.status(204).end();
});
