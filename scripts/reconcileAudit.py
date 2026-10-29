import openpyxl
import json
import os

sjem_path = r'C:\Users\ASUS\Downloads\SAI JYOTHI NEW INVOICE 2026-2027.xlsx'
mnts_path = r'C:\Users\ASUS\Downloads\MN TRADING INVOICES 2026-2027.xlsx'
manifest_path = r'scripts\import_manifest_2026_2027.json'

wb_sjem = openpyxl.load_workbook(sjem_path, data_only=True)
wb_mnts = openpyxl.load_workbook(mnts_path, data_only=True)
manifest = json.load(open(manifest_path, 'r', encoding='utf-8'))

print("=======================================================================")
print("RECONCILIATION AUDIT: WORKBOOKS vs IMPORT MANIFEST")
print("=======================================================================\n")

# 1. Total Sheet Counts
print(f"SJEM Workbook Total Sheets: {len(wb_sjem.sheetnames)}")
print(f"MNTS Workbook Total Sheets: {len(wb_mnts.sheetnames)}")
print(f"Manifest SJEM Invoices:     {len(manifest['invoices']['sjem'])}")
print(f"Manifest MNTS Invoices:     {len(manifest['invoices']['mnts'])}\n")

# 2. Check every SJEM sheet
print("--- SJEM Sheets Reconciliation ---")
sjem_manifest_by_sheet = {inv['sheetName']: inv for inv in manifest['invoices']['sjem']}
sjem_manifest_by_num = {inv['invoiceNumber']: inv for inv in manifest['invoices']['sjem'] if inv['invoiceNumber']}

sjem_total_val = 0.0
sjem_eligible_val = 0.0
sjem_review_val = 0.0

for idx, name in enumerate(wb_sjem.sheetnames):
    inv = sjem_manifest_by_sheet.get(name)
    if not inv:
        print(f"CRITICAL ERROR: Sheet '{name}' missing from manifest!")
        continue
    sjem_total_val += inv['grandTotal']
    if inv['classification'] == 'ELIGIBLE':
        sjem_eligible_val += inv['grandTotal']
    else:
        sjem_review_val += inv['grandTotal']
    
    status_str = f"[{inv['classification']}]"
    inv_no_str = inv['invoiceNumber'] if inv['invoiceNumber'] else '(No Inv #)'
    print(f"  {idx+1:2d}. {name:25s} | {inv_no_str:16s} | Date: {inv['invoiceDate']:10s} | Rs.{inv['grandTotal']:10,.2f} | {status_str}")

print(f"\nSJEM Value Check:")
print(f"  Total Workbook Value: Rs.{sjem_total_val:,.2f}")
print(f"  Eligible Value:       Rs.{sjem_eligible_val:,.2f} ({len([x for x in manifest['invoices']['sjem'] if x['classification']=='ELIGIBLE'])} invoices)")
print(f"  Review Draft Value:   Rs.{sjem_review_val:,.2f} ({len([x for x in manifest['invoices']['sjem'] if x['classification']!='ELIGIBLE'])} invoices)\n")

# 3. Check every MNTS sheet
print("--- MNTS Sheets Reconciliation ---")
mnts_manifest_by_sheet = {inv['sheetName']: inv for inv in manifest['invoices']['mnts']}

mnts_total_val = 0.0
mnts_eligible_val = 0.0
mnts_review_val = 0.0

for idx, name in enumerate(wb_mnts.sheetnames):
    inv = mnts_manifest_by_sheet.get(name)
    if not inv:
        print(f"CRITICAL ERROR: Sheet '{name}' missing from manifest!")
        continue
    mnts_total_val += inv['grandTotal']
    if inv['classification'] == 'ELIGIBLE':
        mnts_eligible_val += inv['grandTotal']
    else:
        mnts_review_val += inv['grandTotal']
    
    status_str = f"[{inv['classification']}]"
    inv_no_str = inv['invoiceNumber'] if inv['invoiceNumber'] else '(No Inv #)'
    print(f"  {idx+1:2d}. {name:25s} | {inv_no_str:16s} | Date: {inv['invoiceDate']:10s} | Rs.{inv['grandTotal']:10,.2f} | {status_str}")

print(f"\nMNTS Value Check:")
print(f"  Total Workbook Value: Rs.{mnts_total_val:,.2f}")
print(f"  Eligible Value:       Rs.{mnts_eligible_val:,.2f} ({len([x for x in manifest['invoices']['mnts'] if x['classification']=='ELIGIBLE'])} invoices)")
print(f"  Review Draft Value:   Rs.{mnts_review_val:,.2f} ({len([x for x in manifest['invoices']['mnts'] if x['classification']!='ELIGIBLE'])} invoices)\n")

# 4. Investigate 022 and 023 specifically
print("=======================================================================")
print("INVESTIGATION: SJEM INVOICES /022 AND /023")
print("=======================================================================")
inv_022 = sjem_manifest_by_num.get('SJEM/26-27/022')
inv_023 = sjem_manifest_by_num.get('SJEM/26-27/023')

print("1. SJEM/26-27/022:")
if inv_022:
    print(f"   - Present in Manifest: YES")
    print(f"   - Sheet Name:          '{inv_022['sheetName']}'")
    print(f"   - Customer:            '{inv_022['customer']['name']}'")
    print(f"   - Customer ID:         '{inv_022['customerId']}'")
    print(f"   - Date:                '{inv_022['invoiceDate']}'")
    print(f"   - Grand Total:         Rs.{inv_022['grandTotal']:,.2f}")
    print(f"   - Status:              '{inv_022['status']}' (Classification: '{inv_022['classification']}')")
    print(f"   - Proposed Path:       '{inv_022['proposedFirestorePath']}'")
else:
    print("   - NOT FOUND!")

print("\n2. SJEM/26-27/023:")
if inv_023:
    print(f"   - Present in Manifest: YES")
    print(f"   - Sheet Name:          '{inv_023['sheetName']}'")
    print(f"   - Customer:            '{inv_023['customer']['name']}'")
    print(f"   - Customer ID:         '{inv_023['customerId']}'")
    print(f"   - Date:                '{inv_023['invoiceDate']}'")
    print(f"   - Grand Total:         Rs.{inv_023['grandTotal']:,.2f}")
    print(f"   - Status:              '{inv_023['status']}' (Classification: '{inv_023['classification']}')")
    print(f"   - Proposed Path:       '{inv_023['proposedFirestorePath']}'")
else:
    print("   - NOT FOUND!")

print("\n=======================================================================")
print("SEQUENCE & DUPLICATE ANALYSIS IN SJEM WORKBOOK")
print("=======================================================================")
# Check which sequence numbers exist
num_to_sheet = {}
for inv in manifest['invoices']['sjem']:
    num = inv['invoiceNumber']
    if num:
        num_to_sheet.setdefault(num, []).append(inv['sheetName'])

for num, sheets in num_to_sheet.items():
    if len(sheets) > 1:
        print(f"DUPLICATE NUMBER DETECTED: {num} on sheets: {sheets}")
    else:
        print(f"  {num:16s} -> Sheet '{sheets[0]}'")

print("\nGrand Totals Across Both Companies:")
print(f"  Combined Workbooks Total: Rs.{(sjem_total_val + mnts_total_val):,.2f}")
print(f"  Combined Eligible Total:  Rs.{(sjem_eligible_val + mnts_eligible_val):,.2f}")
print(f"  Combined Review Total:    Rs.{(sjem_review_val + mnts_review_val):,.2f}")
