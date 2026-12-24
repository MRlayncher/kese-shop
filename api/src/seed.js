import { config } from './config.js';
import { db, transaction } from './db.js';

const categories = [
  ['oolong', 'Улун'],
  ['puer', 'Пуэр'],
  ['green', 'Зелёный'],
  ['red', 'Красный'],
  ['white', 'Белый'],
  ['herbal', 'Травяные сборы'],
  ['ware', 'Посуда'],
];

const products = [
  ['oolong', 'Те Гуаньинь', 'Фуцзянь, Аньси', 'сирень, топлёное молоко', 4200, 50,
    'Слабоферментированный улун из уезда Аньси. Лист скручен в плотные шарики, настой светлый и держит 6-7 проливов.'],
  ['red', 'Дянь Хун', 'Юньнань', 'мед, курага, хлебная корка', 3800, 50,
    'Юньнаньский красный чай с золотыми почками. Мягкий и сладкий, хорош и в гайвани, и в обычном чайнике.'],
  ['oolong', 'Да Хун Пао', 'Фуцзянь, Уишань', 'жареный орех, косточка сливы', 5900, 50,
    'Утёсный улун сильной обжарки. Плотный тёмный настой с минеральным послевкусием.'],
  ['green', 'Сенча Асамуси', 'Сидзуока', 'морская трава, сладкий горошек', 5400, 50,
    'Японская сенча лёгкого пропаривания. Заваривайте водой 70-75 °C, иначе появится горечь.'],
  ['white', 'Бай Му Дань', 'Фуцзянь, Фудин', 'сено, белые цветы', 4600, 50,
    'Белый чай из почек и двух верхних листьев. Выдержан три года, стал мягче и слаще.'],
  ['puer', 'Шу пуэр «Гунтин»', 'Юньнань, Мэнхай', 'мокрый лес, какао', 6900, 100,
    'Шу пуэр из мелких почек. Плотный, гладкий, без запаха ферментации, подходит для долгого чаепития.'],
  ['herbal', 'Горный сбор', 'Заилийский Алатау', 'чабрец, шиповник, душица', 2300, 40,
    'Травы собраны в предгорьях Алатау. Без кофеина, можно пить вечером.'],
  ['ware', 'Кесе «Глина»', 'Алматы', '150 мл, глазурь тэммоку', 6500, null,
    'Пиала ручной работы алматинской мастерской. Каждая немного отличается по цвету глазури.'],
  ['green', 'Лунцзин', 'Чжэцзян, Ханчжоу', 'жареные каштаны, свежая трава', 6100, 50,
    'Плоский прожаренный лист из окрестностей озера Сиху. Настой светлый, с ореховой сладостью.'],
  ['puer', 'Шэн пуэр «Бинлан»', 'Юньнань, Линьцан', 'абрикос, дымок', 7400, 100,
    'Шэн пуэр 2019 года из старых деревьев. Бодрящий, с лёгкой терпкостью и долгим послевкусием.'],
  ['red', 'Цзинь Цзюнь Мэй', 'Фуцзянь, Уишань', 'сухофрукты, ваниль', 8900, 50,
    'Красный чай только из почек. Один из самых сладких красных чаев, держит до 8 проливов.'],
  ['ware', 'Гайвань 150 мл', 'Цзиндэчжэнь', 'белый фарфор, тонкие стенки', 7800, null,
    'Фарфоровая гайвань для любого чая. Тонкие стенки быстро прогреваются и не перебивают вкус.'],
];

const orders = [
  ['Айгерим', '+7 (701) 123-45-67', 'courier', 'ул. Абая 10, кв. 5', [[1, 1], [2, 2], [8, 1]]],
  ['Данияр', '+7 (747) 555-12-30', 'pickup', null, [[6, 1], [10, 1]]],
  ['Мария', '+7 (777) 201-88-14', 'post', 'Астана, пр. Мангилик Ел 45', [[4, 2], [9, 1]]],
  ['Тимур', '+7 (705) 410-09-09', 'courier', 'ул. Жибек Жолы 120, кв. 31', [[3, 1], [12, 1]]],
  ['Алия', '+7 (700) 333-71-02', 'pickup', null, [[5, 1], [7, 3], [11, 1]]],
];

const deliveryCost = { courier: 1200, pickup: 0, post: 1500 };

transaction(() => {
  db.exec('DELETE FROM order_items; DELETE FROM orders; DELETE FROM products; DELETE FROM categories;');

  const insertCategory = db.prepare('INSERT INTO categories (slug, name) VALUES (?, ?)');
  const categoryIds = Object.fromEntries(categories.map(([slug, name]) => [slug, insertCategory.run(slug, name).lastInsertRowid]));

  const insertProduct = db.prepare(`
    INSERT INTO products (category_id, name, region, notes, price, weight_grams, description)
    VALUES (?, ?, ?, ?, ?, ?, ?)`);
  for (const [slug, name, region, notes, price, weight, description] of products) {
    insertProduct.run(categoryIds[slug], name, region, notes, price, weight, description);
  }

  const insertOrder = db.prepare(`
    INSERT INTO orders (customer_name, phone, delivery, address, delivery_cost)
    VALUES (?, ?, ?, ?, ?)`);
  const insertItem = db.prepare(`
    INSERT INTO order_items (order_id, product_id, quantity, price)
    VALUES (?, ?, ?, (SELECT price FROM products WHERE id = ?))`);
  for (const [name, phone, delivery, address, items] of orders) {
    const { lastInsertRowid: orderId } = insertOrder.run(name, phone, delivery, address, deliveryCost[delivery]);
    for (const [productId, quantity] of items) insertItem.run(orderId, productId, quantity, productId);
  }
});

console.log(`база данных: ${config.dbFile}`);
for (const table of ['categories', 'products', 'orders', 'order_items']) {
  const { count } = db.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get();
  console.log(`${table}: ${count} записей`);
}
