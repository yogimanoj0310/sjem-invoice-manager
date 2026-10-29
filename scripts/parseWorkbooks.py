import openpyxl
import re
import json
from datetime import datetime

def clean_str(val):
    if val is None:
        return ''
    return str(val).strip()

def parse_date(date_str):
    if not date_str:
        return None
    date_str = str(date_str).strip()
    # Try different formats
    for fmt in ['%d/%m/%Y', '%d-%m-%Y', '%d.%m.%Y', '%Y-%m-%d', '%d/%m/%y']:
        try:
            return datetime.strptime(date_str, fmt).strftime('%Y-%m-%d')
        except ValueError:
            pass
    # If openpyxl gave a datetime object directly
    if isinstance(date_str, datetime):
        return date_str.strftime('%Y-%m-%d')
    return date_str

def parse_sheet(ws_val, ws_raw, sheet_name, company_id):
    result = {
        'companyId': company_id,
        'sheetName': sheet_name,
        'invoiceNumber': None,
        'rawDate': None,
        'invoiceDate': None,
        'customer': {
            'name': '',
            'address': '',
            'gstin': '',
            'phone': '',
            'state': '',
            'stateCode': ''
        },
        'companySnapshot': {
            'name': '',
            'address': '',
            'gstin': '',
            'phone': '',
            'bankName': '',
            'accountNumber': '',
            'ifscCode': '',
            'branch': ''
        },
        'items': [],
        'taxableAmount': 0.0,
        'cgstRate': 0.0,
        'cgstAmount': 0.0,
        'sgstRate': 0.0,
        'sgstAmount': 0.0,
        'igstRate': 0.0,
        'igstAmount': 0.0,
        'roundOff': 0.0,
        'grandTotal': 0.0,
        'issues': [],
        'classification': 'ELIGIBLE' # 'ELIGIBLE', 'REQUIRES_MANUAL_REVIEW', 'INVALID'
    }

    # 1. Company snapshot extraction from header
    company_name = ''
    company_gstin = ''
    company_address_lines = []
    company_phone = ''

    for r in range(1, 8):
        for c in range(1, 10):
            val = clean_str(ws_val.cell(r, c).value)
            if 'GSTIN:' in val.upper() or 'GSTIN:-' in val.upper():
                m = re.search(r'GSTIN[:\s\-]*([A-Z0-9]{15})', val, re.I)
                if m:
                    company_gstin = m.group(1).strip()
            if 'SAI JYOTHI' in val.upper():
                company_name = 'SAI JYOTHI EARTH MOVERS'
            elif 'M N TRADING' in val.upper() or 'MN TRADING' in val.upper():
                company_name = 'M N TRADING AND SERVICES'
            if ('GUTTURU' in val.upper() or 'PENUKONDA' in val.upper() or 'MAIN BAZAR' in val.upper() or 'D NO:3-149' in val.upper()) and not company_address_lines:
                company_address_lines.append(val)
            if 'CELL:' in val.upper():
                company_phone = val

    result['companySnapshot']['name'] = company_name or ('SAI JYOTHI EARTH MOVERS' if company_id == 'sjem' else 'M N TRADING AND SERVICES')
    result['companySnapshot']['gstin'] = company_gstin or ('37AJAPA1900C1Z8' if company_id == 'sjem' else '37AFDPN0100J1ZW')
    result['companySnapshot']['address'] = ' '.join(company_address_lines)
    result['companySnapshot']['phone'] = company_phone

    # 2. Invoice Number, Date, Customer extraction
    customer_lines = []
    to_found = False
    table_header_row = None

    for r in range(1, 20):
        # Check table header
        for c in range(1, 6):
            val = clean_str(ws_val.cell(r, c).value).upper()
            if 'S.NO' in val or 'SL.NO' in val or 'PARTICULERS' in val or 'PARTICULARS' in val:
                table_header_row = r
                break
        if table_header_row:
            break

        for c in range(1, 12):
            val = clean_str(ws_val.cell(r, c).value)
            # Invoice number
            if not result['invoiceNumber']:
                m = re.search(r'INVOICE\s*(?:NO)?[:\s\-]*([A-Z0-9\/\-]+)', val, re.I)
                if m:
                    result['invoiceNumber'] = m.group(1).strip()
            # Date
            if not result['rawDate']:
                m = re.search(r'DATE[:\s\-]*([0-9\/\.\-]+)', val, re.I)
                if m:
                    result['rawDate'] = m.group(1).strip()
            # Customer GST
            if not result['customer']['gstin']:
                m = re.search(r'Customer\s*GST\s*(?:No)?[:\s\-]*([A-Z0-9]{15})', val, re.I)
                if m:
                    result['customer']['gstin'] = m.group(1).strip()

        # Customer Name & Address (usually col 1 below "TO," until Customer GST or table header)
        c1_val = clean_str(ws_val.cell(r, 1).value)
        if c1_val.upper() in ['TO,', 'TO']:
            to_found = True
            continue
        if to_found and not table_header_row:
            if 'CUSTOMER GST' in c1_val.upper() or 'S.NO' in c1_val.upper() or not c1_val:
                pass
            else:
                customer_lines.append(c1_val)

    if customer_lines:
        result['customer']['name'] = customer_lines[0]
        result['customer']['address'] = ', '.join(customer_lines[1:])

    result['invoiceDate'] = parse_date(result['rawDate'])

    # 3. Bank details extraction from bottom rows
    for r in range(25, 45):
        for c in range(1, 10):
            val = clean_str(ws_val.cell(r, c).value)
            if 'A/C' in val.upper() or 'ACCOUNT' in val.upper():
                m = re.search(r'(?:NO|NUMBER)[:\s\-]*([0-9]{10,20})', val, re.I)
                if m:
                    result['companySnapshot']['accountNumber'] = m.group(1).strip()
            if 'IFSC' in val.upper():
                m = re.search(r'IFSC[:\s\-]*([A-Z0-9]{11})', val, re.I)
                if m:
                    result['companySnapshot']['ifscCode'] = m.group(1).strip()
            if 'KARNATAKA BANK' in val.upper():
                result['companySnapshot']['bankName'] = 'Karnataka Bank'

    # 4. Table Header Columns detection
    # Typical columns:
    # S.NO (col1), PARTICULARS (col2), [HSN/SAC (col5/6)], QTY (col6/7), RATE (col7/8), AMOUNT (col8/9)
    qty_col = None
    rate_col = None
    amount_col = None
    hsn_col = None

    if table_header_row:
        for c in range(1, 12):
            h_val = clean_str(ws_val.cell(table_header_row, c).value).upper()
            if 'QTY' in h_val:
                qty_col = c
            elif 'RATE' in h_val:
                rate_col = c
            elif 'AMOUNT' in h_val:
                amount_col = c
            elif 'SAC' in h_val or 'HSN' in h_val:
                hsn_col = c

    # Fallbacks if columns not found by header text
    if not amount_col:
        amount_col = 9 if company_id == 'mnts' else 8
    if not rate_col:
        rate_col = amount_col - 1
    if not qty_col:
        qty_col = rate_col - 1

    # 5. Extract line items & subtotal/taxes
    subtotal_row = None
    current_item = None

    start_row = (table_header_row + 1) if table_header_row else 15
    for r in range(start_row, 35):
        row_str = ' '.join([clean_str(ws_val.cell(r, c).value).upper() for c in range(1, 12)])
        if 'SUB TOTAL' in row_str or 'SUB-TOTAL' in row_str or 'SUBTOTAL' in row_str:
            subtotal_row = r
            # Find subtotal value
            for c in range(5, 12):
                v = ws_val.cell(r, c).value
                if isinstance(v, (int, float)) and v > 0:
                    result['taxableAmount'] = float(v)
                    break
            break

        # Check for item
        sno = ws_val.cell(r, 1).value
        desc = clean_str(ws_val.cell(r, 2).value)
        amt_val = ws_val.cell(r, amount_col).value
        qty_val = ws_val.cell(r, qty_col).value if qty_col else None
        rate_val = ws_val.cell(r, rate_col).value if rate_col else None
        hsn_val = clean_str(ws_val.cell(r, hsn_col).value) if hsn_col else ''

        if (sno is not None and str(sno).isdigit()) or (amt_val is not None and isinstance(amt_val, (int, float)) and amt_val > 0):
            if current_item:
                result['items'].append(current_item)
            try:
                amt = float(amt_val) if amt_val is not None else 0.0
            except:
                amt = 0.0
            try:
                qty = float(qty_val) if qty_val is not None else 1.0
            except:
                qty = 1.0
            try:
                rate = float(rate_val) if rate_val is not None else amt
            except:
                rate = amt

            current_item = {
                'description': desc,
                'additionalNotes': '',
                'hsnSac': hsn_val or '9973',
                'quantity': qty if qty > 0 else 1.0,
                'rate': rate,
                'amount': amt
            }
        elif desc and current_item:
            # Multi-line description or notes (e.g. "[26 WORKING DAYS]" or "[AP39HD4802]")
            if current_item['additionalNotes']:
                current_item['additionalNotes'] += ' ' + desc
            else:
                current_item['additionalNotes'] = desc

    if current_item:
        result['items'].append(current_item)

    # 6. Extract Taxes, Round off, Grand total using exact amount column
    amt_c = 9 if company_id == 'mnts' else 8
    rate_c = amt_c - 1

    if subtotal_row:
        # Check subtotal at exact amount column
        sub_v = ws_val.cell(subtotal_row, amt_c).value
        if isinstance(sub_v, (int, float)) and sub_v > 0:
            result['taxableAmount'] = float(sub_v)

        for r in range(subtotal_row + 1, subtotal_row + 12):
            row_txt = ' '.join([clean_str(ws_val.cell(r, c).value).upper() for c in range(1, amt_c)])
            cell_amt = ws_val.cell(r, amt_c).value
            cell_rate = ws_val.cell(r, rate_c).value

            val_amt = float(cell_amt) if isinstance(cell_amt, (int, float)) else None
            val_rate = float(cell_rate) if isinstance(cell_rate, (int, float)) else None

            if 'CGST' in row_txt and val_amt is not None:
                result['cgstAmount'] = val_amt
                result['cgstRate'] = (val_rate * 100) if (val_rate and val_rate <= 1.0) else (val_rate or 9.0)
            elif 'SGST' in row_txt and val_amt is not None:
                result['sgstAmount'] = val_amt
                result['sgstRate'] = (val_rate * 100) if (val_rate and val_rate <= 1.0) else (val_rate or 9.0)
            elif 'IGST' in row_txt and val_amt is not None:
                result['igstAmount'] = val_amt
                result['igstRate'] = (val_rate * 100) if (val_rate and val_rate <= 1.0) else (val_rate or 18.0)
            elif 'ROUND OFF' in row_txt and val_amt is not None:
                # Check if it has [-] or if subtracting
                if '[-]' in row_txt or 'LESS' in row_txt or '-' in row_txt:
                    result['roundOff'] = -abs(val_amt)
                else:
                    result['roundOff'] = val_amt
            elif ('GRAND TOTAL' in row_txt or 'TOTAL' in row_txt) and val_amt is not None and not result['grandTotal']:
                result['grandTotal'] = val_amt

    # Fallback grand total if not set
    if not result['grandTotal']:
        for r in range(20, 38):
            row_txt = ' '.join([clean_str(ws_val.cell(r, c).value).upper() for c in range(1, amt_c)])
            if 'GRAND TOTAL' in row_txt or 'TOTAL' in row_txt:
                v = ws_val.cell(r, amt_c).value
                if isinstance(v, (int, float)) and v > 0:
                    result['grandTotal'] = float(v)
                    break

    # 7. Check calculations and flag anomalies
    items_sum = sum(it['amount'] for it in result['items'])
    if abs(items_sum - result['taxableAmount']) > 1.0 and result['taxableAmount'] > 0:
        result['issues'].append(f"Line items sum ({items_sum}) does not match Subtotal ({result['taxableAmount']})")

    calc_total = result['taxableAmount'] + result['cgstAmount'] + result['sgstAmount'] + result['igstAmount']
    if result['roundOff'] != 0.0:
        # Check if roundOff is added or subtracted
        if abs(calc_total - result['roundOff'] - result['grandTotal']) < 1.0:
            result['roundOff'] = -abs(result['roundOff'])
            calc_total += result['roundOff']
        else:
            calc_total += result['roundOff']

    if abs(calc_total - result['grandTotal']) > 2.0 and result['grandTotal'] > 0:
        result['issues'].append(f"Calculated total ({calc_total}) does not match Grand Total ({result['grandTotal']})")

    # Classification logic
    if not result['invoiceNumber']:
        result['issues'].append("Missing invoice number")
        result['classification'] = 'REQUIRES_MANUAL_REVIEW'
    elif result['invoiceNumber'] in ['SJEM', 'MNTS']:
        result['issues'].append(f"Incomplete/un-sequenced invoice number: {result['invoiceNumber']}")
        result['classification'] = 'REQUIRES_MANUAL_REVIEW'

    if not result['invoiceDate']:
        result['issues'].append("Missing or unparseable invoice date")
        result['classification'] = 'REQUIRES_MANUAL_REVIEW'

    if not result['grandTotal'] or result['grandTotal'] <= 0:
        result['issues'].append("Missing or non-positive grand total")
        result['classification'] = 'INVALID'

    if not result['items']:
        result['issues'].append("No line items extracted")
        result['classification'] = 'REQUIRES_MANUAL_REVIEW'

    # Check financial year mismatch
    if result['invoiceDate'] and result['invoiceNumber']:
        dt = result['invoiceDate']
        # India FY: April 1 to March 31
        year = int(dt[:4])
        month = int(dt[5:7])
        calc_fy = f"{str(year)[-2:]}-{str(year+1)[-2:]}" if month >= 4 else f"{str(year-1)[-2:]}-{str(year)[-2:]}"
        
        m_fy = re.search(r'\/([0-9]{2}-[0-9]{2})\/', result['invoiceNumber'])
        if m_fy:
            inv_fy = m_fy.group(1)
            if inv_fy != calc_fy:
                result['issues'].append(f"FY mismatch: Date {dt} is FY {calc_fy}, but Invoice No has {inv_fy}")
                if result['classification'] == 'ELIGIBLE':
                    result['classification'] = 'REQUIRES_MANUAL_REVIEW'

    return result

def main():
    sjem_path = r'C:\Users\ASUS\Downloads\SAI JYOTHI NEW INVOICE 2026-2027.xlsx'
    mnts_path = r'C:\Users\ASUS\Downloads\MN TRADING INVOICES 2026-2027.xlsx'

    wb_sjem_val = openpyxl.load_workbook(sjem_path, data_only=True)
    wb_sjem_raw = openpyxl.load_workbook(sjem_path, data_only=False)

    wb_mnts_val = openpyxl.load_workbook(mnts_path, data_only=True)
    wb_mnts_raw = openpyxl.load_workbook(mnts_path, data_only=False)

    sjem_records = []
    for name in wb_sjem_val.sheetnames:
        rec = parse_sheet(wb_sjem_val[name], wb_sjem_raw[name], name, 'sjem')
        sjem_records.append(rec)

    mnts_records = []
    for name in wb_mnts_val.sheetnames:
        rec = parse_sheet(wb_mnts_val[name], wb_mnts_raw[name], name, 'mnts')
        mnts_records.append(rec)

    all_data = {
        'sjem': sjem_records,
        'mnts': mnts_records
    }

    with open('scripts/extracted_invoices_raw.json', 'w') as f:
        json.dump(all_data, f, indent=2)

    print(f"Parsed {len(sjem_records)} SJEM sheets and {len(mnts_records)} MNTS sheets.")
    print("Saved raw extraction to scripts/extracted_invoices_raw.json")

if __name__ == '__main__':
    main()
