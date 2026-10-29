import json

with open('scripts/extracted_invoices_raw.json', 'r', encoding='utf-8') as f:
    data = json.load(f)

for comp in ['sjem', 'mnts']:
    print(f"\n==================== {comp.upper()} INVOICES ({len(data[comp])} sheets) ====================")
    for inv in data[comp]:
        sheet = inv['sheetName']
        inv_no = str(inv['invoiceNumber'])
        inv_date = str(inv['invoiceDate'])
        total = inv['grandTotal']
        items_cnt = len(inv['items'])
        cls = inv['classification']
        issues = '; '.join(inv['issues']) if inv['issues'] else 'CLEAN'
        cust = inv['customer']['name']
        print(f"{sheet:<25} | {inv_no:<16} | {inv_date:<10} | Rs.{total:>10.2f} | {items_cnt} items | [{cls}]")
        if issues != 'CLEAN':
            print(f"   -> Issues: {issues}")
        print(f"   -> Customer: {cust} (GST: {inv['customer']['gstin'] or 'None'})")
