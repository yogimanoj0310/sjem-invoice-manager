import openpyxl
import re
import json
import hashlib
from datetime import datetime

def clean_str(val):
    if val is None:
        return ''
    return str(val).strip()

def parse_date(date_str):
    if not date_str:
        return None
    date_str = str(date_str).strip()
    for fmt in ['%d/%m/%Y', '%d-%m-%Y', '%d.%m.%Y', '%Y-%m-%d', '%d/%m/%y']:
        try:
            return datetime.strptime(date_str, fmt).strftime('%Y-%m-%d')
        except ValueError:
            pass
    return None

def normalize_inv_number(inv_no):
    if not inv_no:
        return ''
    return re.sub(r'[^A-Z0-9]', '-', inv_no.upper()).strip('-')

def determine_state_and_code(gstin, address):
    # State code mapping for India
    state_code_map = {
        '37': 'Andhra Pradesh',
        '36': 'Telangana',
        '33': 'Tamil Nadu',
        '29': 'Karnataka',
        '27': 'Maharashtra'
    }
    if gstin and len(gstin) >= 2 and gstin[:2].isdigit():
        code = gstin[:2]
        return state_code_map.get(code, 'Other'), code
    
    # Check address
    addr_upper = address.upper()
    if 'TELANGANA' in addr_upper or 'HYDERABAD' in addr_upper:
        return 'Telangana', '36'
    if 'TAMIL NADU' in addr_upper or 'CHENNAI' in addr_upper:
        return 'Tamil Nadu', '33'
    if 'KARNATAKA' in addr_upper or 'BANGALORE' in addr_upper:
        return 'Karnataka', '29'
    return 'Andhra Pradesh', '37'

def parse_full_sheet(ws_val, sheet_name, company_id):
    amt_col = 9 if company_id == 'mnts' else 8
    rate_col = amt_col - 1
    qty_col = rate_col - 1
    hsn_col = 6 if company_id == 'mnts' else None

    # Defaults
    company_name = 'SAI JYOTHI EARTH MOVERS' if company_id == 'sjem' else 'M N TRADING AND SERVICES'
    company_gstin = '37AJAPA1900C1Z8' if company_id == 'sjem' else '37AFDPN0100J1ZW'
    company_pan = 'AJAPA1900C' if company_id == 'sjem' else 'AFDPN0100J'
    company_phone = '+91 9959470537' if company_id == 'sjem' else '9959470537'
    company_acc = '6912000100006101' if company_id == 'sjem' else '6912000100024901'
    company_ifsc = 'KARB0000691'
    company_bank = 'Karnataka Bank'
    company_branch = 'Penukonda Branch' if company_id == 'sjem' else 'Penukonda'
    company_address = '# 4/12, MAIN BAZAR, GUTTURU[ V], PENUKONDA MANDAL, SATYA SAI DIST.AP.-515164' if company_id == 'sjem' else '#3-149C GUTTURU[ V], PENUKONDA MANDAL, SATYA SAI DIST.AP.-515164'

    inv_no = None
    raw_date = None
    cust_gstin = None
    cust_name = ''
    cust_address_lines = []
    to_found = False
    table_header_row = None

    # Search top 20 rows
    for r in range(1, 20):
        c1 = clean_str(ws_val.cell(r, 1).value)
        if c1.upper() in ['TO,', 'TO']:
            to_found = True
            continue

        for c in range(1, 12):
            v = clean_str(ws_val.cell(r, c).value)
            if not inv_no:
                m = re.search(r'INVOICE\s*(?:NO)?[:\s\-]*([A-Z0-9\/\-]+)', v, re.I)
                if m:
                    inv_no = m.group(1).strip()
            if not raw_date:
                m = re.search(r'DATE[:\s\-]*([0-9\/\.\-]+)', v, re.I)
                if m:
                    raw_date = m.group(1).strip()
            if not cust_gstin:
                m = re.search(r'Customer\s*GST\s*(?:No)?[:\s\-]*([A-Z0-9]{15})', v, re.I)
                if m:
                    cust_gstin = m.group(1).strip()

            if 'S.NO' in v.upper() or 'PARTICULERS' in v.upper():
                table_header_row = r

        if to_found and not table_header_row:
            if 'CUSTOMER GST' in c1.upper() or not c1:
                pass
            else:
                cust_address_lines.append(c1)

    if cust_address_lines:
        cust_name = cust_address_lines[0]
        cust_addr = ', '.join(cust_address_lines[1:])
    else:
        cust_addr = ''

    # Check bank details at bottom
    for r in range(25, 45):
        for c in range(1, 10):
            v = clean_str(ws_val.cell(r, c).value)
            m_acc = re.search(r'(?:NO|NUMBER)[:\s\-]*([0-9]{10,20})', v, re.I)
            if m_acc:
                company_acc = m_acc.group(1).strip()
            m_ifsc = re.search(r'IFSC[:\s\-]*([A-Z0-9]{11})', v, re.I)
            if m_ifsc:
                company_ifsc = m_ifsc.group(1).strip()

    # Extract items
    items = []
    current_item = None
    subtotal_row = None
    taxable_amount = 0.0

    start_r = (table_header_row + 1) if table_header_row else 15
    for r in range(start_r, 35):
        row_txt = ' '.join([clean_str(ws_val.cell(r, c).value).upper() for c in range(1, 12)])
        if 'SUB TOTAL' in row_txt or 'SUBTOTAL' in row_txt:
            subtotal_row = r
            sub_v = ws_val.cell(r, amt_col).value
            if isinstance(sub_v, (int, float)):
                taxable_amount = float(sub_v)
            break

        sno = ws_val.cell(r, 1).value
        desc = clean_str(ws_val.cell(r, 2).value)
        amt_v = ws_val.cell(r, amt_col).value
        qty_v = ws_val.cell(r, qty_col).value
        rate_v = ws_val.cell(r, rate_col).value
        hsn_v = clean_str(ws_val.cell(r, hsn_col).value) if hsn_col else ''

        if (sno is not None and str(sno).isdigit()) or (amt_v is not None and isinstance(amt_v, (int, float)) and amt_v > 0):
            if current_item:
                items.append(current_item)
            try:
                amt = float(amt_v) if amt_v is not None else 0.0
            except:
                amt = 0.0
            try:
                qty = float(qty_v) if qty_v is not None else 1.0
            except:
                qty = 1.0
            try:
                rate = float(rate_v) if rate_v is not None else amt
            except:
                rate = amt

            item_id = f"item-{len(items)+1}"
            current_item = {
                'id': item_id,
                'description': desc,
                'additionalNotes': '',
                'hsnSac': hsn_v or '9973',
                'quantity': qty if qty > 0 else 1.0,
                'unit': 'Days' if 'DAY' in desc.upper() else ('Hours' if 'HOUR' in desc.upper() else ('Month' if 'MONTH' in desc.upper() else 'Units')),
                'rate': rate,
                'taxableAmount': amt,
                'gstRate': 18,
                'cgstAmount': 0.0,
                'sgstAmount': 0.0,
                'igstAmount': 0.0,
                'totalAmount': amt
            }
        elif desc and current_item:
            if current_item['additionalNotes']:
                current_item['additionalNotes'] += ' ' + desc
            else:
                current_item['additionalNotes'] = desc

    if current_item:
        items.append(current_item)

    # Taxes
    cgst_rate, cgst_amt = 0.0, 0.0
    sgst_rate, sgst_amt = 0.0, 0.0
    igst_rate, igst_amt = 0.0, 0.0
    round_off = 0.0
    grand_total = 0.0

    if subtotal_row:
        for r in range(subtotal_row + 1, subtotal_row + 12):
            row_txt = ' '.join([clean_str(ws_val.cell(r, c).value).upper() for c in range(1, amt_col)])
            amt_val = ws_val.cell(r, amt_col).value
            rate_val = ws_val.cell(r, rate_col).value

            val_amt = float(amt_val) if isinstance(amt_val, (int, float)) else None
            val_rate = float(rate_val) if isinstance(rate_val, (int, float)) else None

            if 'CGST' in row_txt and val_amt is not None:
                cgst_amt = val_amt
                cgst_rate = (val_rate * 100) if (val_rate and val_rate <= 1.0) else (val_rate or 9.0)
            elif 'SGST' in row_txt and val_amt is not None:
                sgst_amt = val_amt
                sgst_rate = (val_rate * 100) if (val_rate and val_rate <= 1.0) else (val_rate or 9.0)
            elif 'IGST' in row_txt and val_amt is not None:
                igst_amt = val_amt
                igst_rate = (val_rate * 100) if (val_rate and val_rate <= 1.0) else (val_rate or 18.0)
            elif 'ROUND OFF' in row_txt and val_amt is not None:
                round_off = val_amt
            elif ('GRAND TOTAL' in row_txt or 'TOTAL' in row_txt) and val_amt is not None and not grand_total:
                grand_total = val_amt

    if not grand_total:
        for r in range(20, 38):
            row_txt = ' '.join([clean_str(ws_val.cell(r, c).value).upper() for c in range(1, amt_col)])
            if 'GRAND TOTAL' in row_txt or 'TOTAL' in row_txt:
                v = ws_val.cell(r, amt_col).value
                if isinstance(v, (int, float)) and v > 0:
                    grand_total = float(v)
                    break

    # Auto-detect whether round-off is an addition or deduction to match grand total
    tax_sum = taxable_amount + cgst_amt + sgst_amt + igst_amt
    if round_off != 0.0 and grand_total > 0:
        if abs(tax_sum - abs(round_off) - grand_total) < 0.05:
            round_off = -abs(round_off)
        elif abs(tax_sum + abs(round_off) - grand_total) < 0.05:
            round_off = abs(round_off)

    inv_date = parse_date(raw_date)
    cust_state, cust_state_code = determine_state_and_code(cust_gstin, cust_addr)
    is_interstate = (cust_state_code != '37') if cust_state_code else False

    # Allocate taxes to items proportionally
    total_gst = cgst_amt + sgst_amt + igst_amt
    for it in items:
        if taxable_amount > 0:
            ratio = it['taxableAmount'] / taxable_amount
            it['cgstAmount'] = round(cgst_amt * ratio, 2)
            it['sgstAmount'] = round(sgst_amt * ratio, 2)
            it['igstAmount'] = round(igst_amt * ratio, 2)
            it['totalAmount'] = round(it['taxableAmount'] + (it['cgstAmount'] + it['sgstAmount'] + it['igstAmount']), 2)
        else:
            it['totalAmount'] = it['taxableAmount']

    # Customer ID assignment: check if existing verified customer (JMR INFRA)
    if 'JMR INFRA' in cust_name.upper():
        customer_id = 'cust-munlm4jaxlb'
    else:
        cust_key = cust_gstin if cust_gstin else re.sub(r'[^a-z0-9]', '', cust_name.lower())
        cust_hash = hashlib.md5(cust_key.encode('utf-8')).hexdigest()[:8]
        customer_id = f"cust-rec-{cust_hash}"

    # Deterministic Document ID
    norm_num = normalize_inv_number(inv_no).lower()
    if norm_num:
        if norm_num.startswith(f"{company_id}-"):
            doc_id = f"inv-{norm_num}"
        else:
            doc_id = f"inv-{company_id}-{norm_num}"
    else:
        sheet_slug = re.sub(r'[^a-z0-9]', '-', sheet_name.lower()).strip('-')
        doc_id = f"inv-{company_id}-review-{sheet_slug}"

    # Verification / Classification
    issues = []
    classification = 'ELIGIBLE'

    if not inv_no:
        issues.append("Missing invoice number on sheet")
        classification = 'REQUIRES_MANUAL_REVIEW'
    elif inv_no in ['SJEM', 'MNTS']:
        issues.append(f"Un-sequenced invoice number: '{inv_no}'")
        classification = 'REQUIRES_MANUAL_REVIEW'

    if not inv_date:
        issues.append(f"Missing or invalid date (raw: '{raw_date}')")
        classification = 'REQUIRES_MANUAL_REVIEW'

    if grand_total <= 0:
        issues.append(f"Grand total is non-positive ({grand_total})")
        classification = 'INVALID'

    # FY Check
    financial_year = '26-27'
    if inv_date:
        yr = int(inv_date[:4])
        mo = int(inv_date[5:7])
        calc_fy = f"{str(yr)[-2:]}-{str(yr+1)[-2:]}" if mo >= 4 else f"{str(yr-1)[-2:]}-{str(yr)[-2:]}"
        financial_year = calc_fy
        if inv_no:
            m_fy = re.search(r'\/([0-9]{2}-[0-9]{2})\/', inv_no)
            if m_fy and m_fy.group(1) != calc_fy:
                issues.append(f"FY mismatch: Date {inv_date} is FY {calc_fy}, but Invoice No is {m_fy.group(1)}")
                if classification == 'ELIGIBLE':
                    classification = 'REQUIRES_MANUAL_REVIEW'

    # Calculation Check
    calc_sum = round(taxable_amount + cgst_amt + sgst_amt + igst_amt + round_off, 2)
    if abs(calc_sum - grand_total) > 1.0 and grand_total > 0:
        issues.append(f"Calculation difference: Subtotal({taxable_amount}) + Taxes({total_gst}) + RoundOff({round_off}) = {calc_sum} vs GrandTotal({grand_total})")
        if classification == 'ELIGIBLE':
            classification = 'REQUIRES_MANUAL_REVIEW'

    # Status: draft for manual review, pending for verified eligible
    invoice_status = 'draft' if classification == 'REQUIRES_MANUAL_REVIEW' else 'pending'

    return {
        'id': doc_id,
        'companyId': company_id,
        'sheetName': sheet_name,
        'invoiceNumber': inv_no if inv_no else '',
        'originalInvoiceNumber': inv_no,
        'invoiceDate': inv_date or '',
        'rawDate': raw_date,
        'financialYear': financial_year,
        'classification': classification,
        'issues': issues,
        'reviewReason': '; '.join(issues) if issues else None,
        'customerId': customer_id,
        'customer': {
            'id': customer_id,
            'name': cust_name,
            'companyName': cust_name,
            'gstin': cust_gstin or '',
            'address': cust_addr,
            'city': 'Penukonda' if 'PENUKONDA' in cust_addr.upper() else ('Hyderabad' if 'HYDERABAD' in cust_addr.upper() else ('Chennai' if 'CHENNAI' in cust_addr.upper() else 'Gutturu')),
            'state': cust_state,
            'stateCode': cust_state_code,
            'phone': '',
            'email': ''
        },
        'companySnapshot': {
            'name': company_name,
            'tagline': 'Roller, JCB, Crane Rentals.' if company_id == 'sjem' else 'Trading, Heavy Equipment & Industrial Services',
            'proprietor': 'M Aruna Jyothi' if company_id == 'sjem' else 'M Nagesh',
            'gstin': company_gstin,
            'pan': company_pan,
            'phone': company_phone,
            'email': 'sjemguttur@gmail.com' if company_id == 'sjem' else 'yogimanojexpert@gmail.com',
            'address': company_address,
            'city': 'GUTTURU',
            'state': 'Andhra Pradesh',
            'stateCode': '37',
            'pincode': '515164',
            'bankName': company_bank,
            'accountNumber': company_acc,
            'ifscCode': company_ifsc,
            'branch': company_branch
        },
        'placeOfSupply': cust_state,
        'placeOfSupplyCode': cust_state_code,
        'isInterState': is_interstate,
        'items': items,
        'taxableAmount': taxable_amount,
        'cgstAmount': cgst_amt,
        'sgstAmount': sgst_amt,
        'igstAmount': igst_amt,
        'totalGstAmount': round(total_gst, 2),
        'roundOff': round_off,
        'grandTotal': grand_total,
        'amountInWords': '',
        'status': invoice_status,
        'notes': f"Imported from workbook sheet: {sheet_name}",
        'terms': '1. Payment is strictly due upon receipt or within agreed credit terms.\n2. Diesel / fuel & operator accommodations as per agreed contract terms.\n3. Working hours calculated based on hour-meter reading or certified shift log book.\n4. Subject to AP jurisdiction only.',
        'proposedFirestorePath': f"invoices/{doc_id}"
    }

def main():
    sjem_path = r'C:\Users\ASUS\Downloads\SAI JYOTHI NEW INVOICE 2026-2027.xlsx'
    mnts_path = r'C:\Users\ASUS\Downloads\MN TRADING INVOICES 2026-2027.xlsx'

    wb_sjem = openpyxl.load_workbook(sjem_path, data_only=True)
    wb_mnts = openpyxl.load_workbook(mnts_path, data_only=True)

    sjem_manifest = []
    for sheet in wb_sjem.sheetnames:
        rec = parse_full_sheet(wb_sjem[sheet], sheet, 'sjem')
        sjem_manifest.append(rec)

    mnts_manifest = []
    for sheet in wb_mnts.sheetnames:
        rec = parse_full_sheet(wb_mnts[sheet], sheet, 'mnts')
        mnts_manifest.append(rec)

    # Extract deduplicated customers
    all_invoices = sjem_manifest + mnts_manifest
    customer_map = {}
    for inv in all_invoices:
        c = inv['customer']
        cid = c['id']
        if cid not in customer_map:
            customer_map[cid] = {
                'id': cid,
                'name': c['name'],
                'companyName': c['companyName'],
                'gstin': c['gstin'],
                'address': c['address'],
                'city': c['city'],
                'state': c['state'],
                'stateCode': c['stateCode'],
                'phone': c['phone'],
                'email': c['email'],
                'isExistingInFirestore': (cid == 'cust-munlm4jaxlb'),
                'proposedFirestorePath': f"customers/{cid}",
                'associatedInvoicesCount': 0,
                'associatedCompanies': set()
            }
        customer_map[cid]['associatedInvoicesCount'] += 1
        customer_map[cid]['associatedCompanies'].add(inv['companyId'])

    customer_list = []
    for c in customer_map.values():
        c['associatedCompanies'] = sorted(list(c['associatedCompanies']))
        customer_list.append(c)

    manifest = {
        'metadata': {
            'generatedAt': datetime.utcnow().isoformat() + 'Z',
            'sourceWorkbooks': {
                'sjem': 'SAI JYOTHI NEW INVOICE 2026-2027.xlsx',
                'mnts': 'MN TRADING INVOICES 2026-2027.xlsx'
            },
            'databaseTarget': {
                'projectId': 'sjem-a7c5f',
                'databaseId': 'ai-studio-sjeminvoicemanag-e80c5492-2997-44d2-9374-d3339a40a3aa'
            },
            'counts': {
                'sjem': {
                    'total': len(sjem_manifest),
                    'eligible': len([x for x in sjem_manifest if x['classification'] == 'ELIGIBLE']),
                    'requiresReview': len([x for x in sjem_manifest if x['classification'] == 'REQUIRES_MANUAL_REVIEW']),
                    'invalid': len([x for x in sjem_manifest if x['classification'] == 'INVALID']),
                    'totalValue': sum(x['grandTotal'] for x in sjem_manifest),
                    'eligibleValue': sum(x['grandTotal'] for x in sjem_manifest if x['classification'] == 'ELIGIBLE')
                },
                'mnts': {
                    'total': len(mnts_manifest),
                    'eligible': len([x for x in mnts_manifest if x['classification'] == 'ELIGIBLE']),
                    'requiresReview': len([x for x in mnts_manifest if x['classification'] == 'REQUIRES_MANUAL_REVIEW']),
                    'invalid': len([x for x in mnts_manifest if x['classification'] == 'INVALID']),
                    'totalValue': sum(x['grandTotal'] for x in mnts_manifest),
                    'eligibleValue': sum(x['grandTotal'] for x in mnts_manifest if x['classification'] == 'ELIGIBLE')
                },
                'customers': {
                    'totalReferenced': len(customer_list),
                    'existingInFirestore': len([c for c in customer_list if c['isExistingInFirestore']]),
                    'proposedForCreation': len([c for c in customer_list if not c['isExistingInFirestore']])
                }
            }
        },
        'customers': customer_list,
        'invoices': {
            'sjem': sjem_manifest,
            'mnts': mnts_manifest
        }
    }

    manifest_path = 'scripts/import_manifest_2026_2027.json'
    with open(manifest_path, 'w', encoding='utf-8') as f:
        json.dump(manifest, f, indent=2)

    print(f"Import Manifest successfully created at: {manifest_path}")
    print(f"SJEM: {manifest['metadata']['counts']['sjem']['total']} sheets (Eligible: {manifest['metadata']['counts']['sjem']['eligible']}, Review: {manifest['metadata']['counts']['sjem']['requiresReview']}, Total: Rs.{manifest['metadata']['counts']['sjem']['totalValue']:,.2f})")
    print(f"MNTS: {manifest['metadata']['counts']['mnts']['total']} sheets (Eligible: {manifest['metadata']['counts']['mnts']['eligible']}, Review: {manifest['metadata']['counts']['mnts']['requiresReview']}, Total: Rs.{manifest['metadata']['counts']['mnts']['totalValue']:,.2f})")

if __name__ == '__main__':
    main()
