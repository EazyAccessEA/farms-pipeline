export const normalizePhone = (raw?: string) =>
  raw ? raw.replace(/\s+/g, "") : undefined;

export const normalizePostcode = (raw?: string) =>
  raw ? raw.toUpperCase().replace(/\s+/g, "") : undefined;
