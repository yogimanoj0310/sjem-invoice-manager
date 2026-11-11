export interface AddressComponents {
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Cleanly formats a company address, ensuring street/locality, city, state,
 * and PIN code appear only once without duplicate repetitions.
 *
 * Example:
 * If address is "Plot No. 12, Main Road, Gutturu, Andhra Pradesh - 515164",
 * city is "Gutturu", state is "Andhra Pradesh", and pincode is "515164",
 * it outputs: "Plot No. 12, Main Road, Gutturu, Andhra Pradesh - 515164"
 * instead of repeating Gutturu, Andhra Pradesh, and 515164 multiple times.
 */
export function formatCompanyAddress(company: AddressComponents): string {
  if (!company) return '';

  const rawAddress = (company.address || '').trim();
  const rawCity = (company.city || '').trim();
  const rawState = (company.state || '').trim();
  const rawPincode = (company.pincode || '').trim();

  // If address is empty, assemble cleanly from city, state, pincode
  if (!rawAddress) {
    const parts: string[] = [];
    if (rawCity) parts.push(rawCity);
    if (rawState) parts.push(rawState);
    const main = parts.join(', ');
    if (main && rawPincode) return `${main} - ${rawPincode}`;
    return main || rawPincode || '';
  }

  // 1. Identify effective PIN code (either from rawPincode or embedded 6-digit regex)
  const pinMatch = rawAddress.match(/\b\d{6}\b/);
  const effectivePincode = rawPincode || (pinMatch ? pinMatch[0] : '');

  // 2. Strip embedded PIN code and trailing dash/labels from rawAddress
  let cleaned = rawAddress;
  if (effectivePincode) {
    const pinRegex = new RegExp(
      `(?:[-–—, ]*\\s*(?:pin|pincode|pin\\s*code)?\\s*[:.-]?\\s*)?\\b${effectivePincode}\\b`,
      'gi'
    );
    cleaned = cleaned.replace(pinRegex, '');
  }

  // 3. Strip trailing punctuation/dashes left by pin removal
  cleaned = cleaned.replace(/[-–—, ]+$/, '').trim();

  // 4. Tokenize by commas
  const segments = cleaned
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  // 5. Filter out segments that duplicate city or state
  const deduplicatedSegments: string[] = [];
  const seenLower = new Set<string>();

  for (const seg of segments) {
    const lower = seg.toLowerCase();

    // Check if segment is exactly state or "state: <state>"
    if (
      rawState &&
      (lower === rawState.toLowerCase() ||
        lower === `state: ${rawState.toLowerCase()}` ||
        lower === `- ${rawState.toLowerCase()}`)
    ) {
      continue;
    }

    // Check if segment is exactly city or "city: <city>"
    if (
      rawCity &&
      (lower === rawCity.toLowerCase() ||
        lower === `city: ${rawCity.toLowerCase()}`)
    ) {
      continue;
    }

    // Deduplicate identical repeated segments
    if (seenLower.has(lower)) {
      continue;
    }

    seenLower.add(lower);
    deduplicatedSegments.push(seg);
  }

  // 6. Check if any remaining segment still contains city or state as a full word
  const hasCityEmbedded = rawCity
    ? deduplicatedSegments.some((s) =>
        new RegExp(`\\b${escapeRegExp(rawCity)}\\b`, 'i').test(s)
      )
    : false;

  const hasStateEmbedded = rawState
    ? deduplicatedSegments.some((s) =>
        new RegExp(`\\b${escapeRegExp(rawState)}\\b`, 'i').test(s)
      )
    : false;

  // 7. Assemble final list of components in standard order
  const finalParts = [...deduplicatedSegments];

  if (rawCity && !hasCityEmbedded) {
    finalParts.push(rawCity);
  }

  if (rawState && !hasStateEmbedded) {
    finalParts.push(rawState);
  }

  let result = finalParts.join(', ');

  // 8. Append PIN code if available
  if (effectivePincode) {
    result = result ? `${result} - ${effectivePincode}` : effectivePincode;
  }

  return result;
}

export const formatAddress = formatCompanyAddress;

