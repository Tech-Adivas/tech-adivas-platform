// The downloadable dataset packs of the course. Lessons and labs refer to these ids; scripts/da/pack-datasets.mjs builds the files.
import {DATA} from './tokens.mjs';
export const PACKS = [
  {id: 'DS-01', file: 'retail_data_csv.zip', title: 'Tamarind Lane Retail: CSV tables (sales, products, customers, branches, returns, calendar)', from: ['retail/branches.csv', 'retail/products.csv', 'retail/customers.csv', 'retail/sales.csv', 'retail/returns.csv', 'retail/calendar.csv'], note: '5,000 sales lines, 250 products, 600 customers, 5 branches, 150 returns and a 731-day calendar (2024 and 2025). All fictional.'},
  {id: 'DS-02', file: 'retail_workbook.xlsx', title: 'Tamarind Lane Retail: Excel workbook (the same tables as Excel Tables)', from: ['retail/retail_workbook.xlsx'], note: 'Sales, Products, Customers, Branches and Returns sheets, each already an Excel Table.'},
  {id: 'DS-03', file: 'sales_messy.xlsx', title: 'Messy sales export (Excel, 314 rows) for the cleaning lab', from: ['messy/sales_messy.xlsx'], note: 'A deliberately untidy sheet: duplicates, blanks, inconsistent spelling, text dates and text numbers.'},
  {id: 'DS-04', file: 'sales_messy.csv', title: 'Messy sales export (CSV) for the data-quality audit', from: ['messy/sales_messy.csv'], note: 'The same untidy data as a CSV file, for the audit and for Power BI.'},
  {id: 'DS-05', file: 'sales_monthly_2025.zip', title: 'Twelve monthly sales exports for 2025 (CSV)', from: ['monthly/sales_2025-01.csv', 'monthly/sales_2025-02.csv', 'monthly/sales_2025-03.csv', 'monthly/sales_2025-04.csv', 'monthly/sales_2025-05.csv', 'monthly/sales_2025-06.csv', 'monthly/sales_2025-07.csv', 'monthly/sales_2025-08.csv', 'monthly/sales_2025-09.csv', 'monthly/sales_2025-10.csv', 'monthly/sales_2025-11.csv', 'monthly/sales_2025-12.csv'], note: 'One file per month with the realistic export quirks that the Power Query lab teaches you to handle.'},
  {id: 'DS-06', file: 'retail_sql_scripts.zip', title: 'PostgreSQL scripts: schema, CSV load and a ready-to-run insert script', from: ['sql/schema.sql', 'sql/load_psql.sql', 'sql/retail_inserts.sql'], note: 'Run schema.sql, then either load_psql.sql with the CSV files or retail_inserts.sql on its own.'},
  {id: 'DS-07', file: 'ai_drafts_to_verify.txt', title: 'AI-written drafts to verify (DAX, SQL and a business summary)', from: ['../../da/src/ai_drafts_to_verify.txt'], note: 'Six drafts that look professional. Your job in the AI lab is to test each one against the data.'},
];
export const PACK_IDS = PACKS.map(p => p.id);
export const dataFile = rel => `${DATA}/${rel}`;
