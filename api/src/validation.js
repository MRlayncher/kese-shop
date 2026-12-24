export function validateId(req, res, next, value) {
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({ error: 'id должен быть целым числом больше 0' });
  }
  req.id = id;
  next();
}

export const isPositiveInt = (value) => Number.isInteger(value) && value > 0;

export const isText = (value, minLength = 1) => typeof value === 'string' && value.trim().length >= minLength;
