-- Run from psql in the folder that holds the CSV files, after schema.sql:   psql -d retail -f load_psql.sql
\copy branches  FROM 'branches.csv'  WITH (FORMAT csv, HEADER true)
\copy products  FROM 'products.csv'  WITH (FORMAT csv, HEADER true)
\copy customers FROM 'customers.csv' WITH (FORMAT csv, HEADER true)
\copy calendar  FROM 'calendar.csv'  WITH (FORMAT csv, HEADER true)
\copy sales     FROM 'sales.csv'     WITH (FORMAT csv, HEADER true)
\copy returns   FROM 'returns.csv'   WITH (FORMAT csv, HEADER true)
SELECT 'sales' AS table_name, count(*) FROM sales UNION ALL SELECT 'products', count(*) FROM products UNION ALL SELECT 'customers', count(*) FROM customers UNION ALL SELECT 'branches', count(*) FROM branches UNION ALL SELECT 'returns', count(*) FROM returns UNION ALL SELECT 'calendar', count(*) FROM calendar;
