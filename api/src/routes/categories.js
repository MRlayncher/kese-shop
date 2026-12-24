import { Router } from 'express';
import { db } from '../db.js';
import { validateId } from '../validation.js';

export const categoriesRouter = Router();
categoriesRouter.param('id', validateId);

const selectCategory = `
  SELECT c.id, c.slug, c.name, COUNT(p.id) AS products
  FROM categories c
  LEFT JOIN products p ON p.category_id = c.id`;

categoriesRouter.get('/', (req, res) => {
  res.json(db.prepare(`${selectCategory} GROUP BY c.id ORDER BY c.id`).all());
});

categoriesRouter.get('/:id', (req, res) => {
  const category = db.prepare(`${selectCategory} WHERE c.id = ? GROUP BY c.id`).get(req.id);
  if (!category) return res.status(404).json({ error: 'категория не найдена' });
  res.json(category);
});
