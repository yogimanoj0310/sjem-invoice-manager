import json

with open('scripts/extracted_invoices_raw.json', 'r', encoding='utf-8') as f:
    data = json.load(f)

custs = {}
for comp in ['sjem', 'mnts']:
    for inv in data[comp]:
        c = inv['customer']
        name = c['name'].strip()
        gst = c['gstin'].strip()
        key = gst if gst else name
        if key not in custs:
            custs[key] = {
                'name': name,
                'gstin': gst,
                'address': c['address'],
                'companies': set([comp]),
                'invoiceCount': 1
            }
        else:
            custs[key]['companies'].add(comp)
            custs[key]['invoiceCount'] += 1

print(f"Total Unique Customers in Workbooks: {len(custs)}\n")
for k, v in sorted(custs.items(), key=lambda x: x[1]['name']):
    comp_str = ', '.join(v['companies'])
    print(f"- Name: {v['name']}")
    print(f"  GSTIN: {v['gstin'] or 'None (Unregistered/Cash)'}")
    print(f"  Invoices: {v['invoiceCount']} (Companies: {comp_str})")
    print(f"  Address: {v['address']}")
    print()
