"""Writes the two Excel workbooks for the Data Analytics & Power BI course from the JSON the generator leaves beside them.
retail_workbook.xlsx : Sales, Products, Customers, Branches, Returns as proper Excel data (real numbers and real dates).
sales_messy.xlsx     : the deliberately untidy 300-row sheet; values that the lab says are text STAY text."""
import json, sys, datetime
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill
from openpyxl.worksheet.table import Table, TableStyleInfo

out = sys.argv[1]
retail = json.load(open(f"{out}/_retail.json"))
messy = json.load(open(f"{out}/messy/_messy.json"))
HEAD = PatternFill("solid", fgColor="DA0202")
DATE_COLS = {"order_date", "opened_on", "joined_on", "return_date"}

def sheet(wb, name, head, rows, table=True):
    ws = wb.create_sheet(name)
    ws.append(head)
    for r in rows:
        row = []
        for h, v in zip(head, r):
            if h in DATE_COLS and isinstance(v, str) and len(v) == 10 and v[4] == "-":
                row.append(datetime.date.fromisoformat(v))
            else:
                row.append(v)
        ws.append(row)
    for c in ws[1]:
        c.font = Font(bold=True, color="FFFFFF"); c.fill = HEAD
    for i, h in enumerate(head, 1):
        ws.column_dimensions[ws.cell(1, i).column_letter].width = max(12, min(34, len(h) + 4))
        if h in DATE_COLS:
            for cell in ws.iter_cols(min_col=i, max_col=i, min_row=2):
                for c in cell: c.number_format = "yyyy-mm-dd"
    ws.freeze_panes = "A2"
    if table:
        t = Table(displayName=name.replace(" ", ""), ref=ws.dimensions)
        t.tableStyleInfo = TableStyleInfo(name="TableStyleMedium2", showRowStripes=True)
        ws.add_table(t)
    return ws

wb = Workbook(); wb.remove(wb.active)
for name, key in [("Sales", "sales"), ("Products", "products"), ("Customers", "customers"), ("Branches", "branches"), ("Returns", "returns")]:
    sheet(wb, name, retail[key]["head"], retail[key]["rows"])
wb.save(f"{out}/retail/retail_workbook.xlsx")

wm = Workbook(); ws = wm.active; ws.title = "Sales export"
ws.append(messy["head"])
for r in messy["rows"]:
    row = []
    for h, v in zip(messy["head"], r):
        if v == "": row.append(None)
        elif h in ("Qty", "Unit Price", "Discount %") and v.lstrip("-").isdigit(): row.append(int(v))   # plain numbers are numbers; "3 pcs" and "₹1,250" stay text
        elif h == "Order Date" and len(v) == 10 and v[4] == "-": row.append(datetime.date.fromisoformat(v))
        else: row.append(v)
    ws.append(row)
for c in ws[1]: c.font = Font(bold=True)
for i, w in enumerate([11, 14, 18, 12, 38, 16, 9, 12, 11, 15], 1): ws.column_dimensions[ws.cell(1, i).column_letter].width = w
for col in ws.iter_cols(min_col=2, max_col=2, min_row=2):
    for c in col:
        if isinstance(c.value, datetime.date): c.number_format = "yyyy-mm-dd"
wm.save(f"{out}/messy/sales_messy.xlsx")
