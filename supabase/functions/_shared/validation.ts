/**
 * Input validation utilities using Zod-like patterns
 * Lightweight validation without external dependencies
 */

export interface ValidationResult<T> {
  success: boolean;
  data?: T;
  error?: string;
}

/**
 * Validate phone number
 */
export function validatePhone(phone: string): ValidationResult<string> {
  if (!phone || typeof phone !== 'string') {
    return { success: false, error: 'Phone number is required' };
  }
  
  // Remove all non-digits
  const cleaned = phone.replace(/\D/g, '');
  
  if (cleaned.length < 10 || cleaned.length > 15) {
    return { success: false, error: 'Phone number must be 10-15 digits' };
  }
  
  // Normalize to E.164 format
  let normalized = cleaned;
  if (normalized.length === 10) {
    normalized = '1' + normalized; // Assume US
  }
  if (!normalized.startsWith('+')) {
    normalized = '+' + normalized;
  }
  
  return { success: true, data: normalized };
}

/**
 * Validate email
 */
export function validateEmail(email: string): ValidationResult<string> {
  if (!email || typeof email !== 'string') {
    return { success: false, error: 'Email is required' };
  }
  
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return { success: false, error: 'Invalid email format' };
  }
  
  return { success: true, data: email.toLowerCase().trim() };
}

/**
 * Validate UUID
 */
export function validateUUID(uuid: string): ValidationResult<string> {
  if (!uuid || typeof uuid !== 'string') {
    return { success: false, error: 'UUID is required' };
  }
  
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(uuid)) {
    return { success: false, error: 'Invalid UUID format' };
  }
  
  return { success: true, data: uuid };
}

/**
 * Validate string with length constraints
 */
export function validateString(
  value: string,
  options: { minLength?: number; maxLength?: number; fieldName?: string } = {}
): ValidationResult<string> {
  const { minLength = 1, maxLength = 10000, fieldName = 'Field' } = options;
  
  if (!value || typeof value !== 'string') {
    return { success: false, error: `${fieldName} is required` };
  }
  
  const trimmed = value.trim();
  
  if (trimmed.length < minLength) {
    return { success: false, error: `${fieldName} must be at least ${minLength} characters` };
  }
  
  if (trimmed.length > maxLength) {
    return { success: false, error: `${fieldName} must be at most ${maxLength} characters` };
  }
  
  return { success: true, data: trimmed };
}

/**
 * Validate number
 */
export function validateNumber(
  value: any,
  options: { min?: number; max?: number; fieldName?: string } = {}
): ValidationResult<number> {
  const { min, max, fieldName = 'Value' } = options;
  
  const num = typeof value === 'string' ? parseFloat(value) : value;
  
  if (typeof num !== 'number' || isNaN(num)) {
    return { success: false, error: `${fieldName} must be a number` };
  }
  
  if (min !== undefined && num < min) {
    return { success: false, error: `${fieldName} must be at least ${min}` };
  }
  
  if (max !== undefined && num > max) {
    return { success: false, error: `${fieldName} must be at most ${max}` };
  }
  
  return { success: true, data: num };
}

/**
 * Validate date/datetime string
 */
export function validateDateTime(value: string): ValidationResult<Date> {
  if (!value || typeof value !== 'string') {
    return { success: false, error: 'Date/time is required' };
  }
  
  const date = new Date(value);
  
  if (isNaN(date.getTime())) {
    return { success: false, error: 'Invalid date/time format' };
  }
  
  return { success: true, data: date };
}

/**
 * Validate enum value
 */
export function validateEnum<T extends string>(
  value: string,
  allowedValues: readonly T[],
  fieldName: string = 'Value'
): ValidationResult<T> {
  if (!value || typeof value !== 'string') {
    return { success: false, error: `${fieldName} is required` };
  }
  
  if (!allowedValues.includes(value as T)) {
    return { success: false, error: `${fieldName} must be one of: ${allowedValues.join(', ')}` };
  }
  
  return { success: true, data: value as T };
}

/**
 * Sanitize string to prevent XSS
 */
export function sanitizeString(value: string): string {
  if (!value || typeof value !== 'string') return '';
  
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .trim();
}

/**
 * Validate SMS body
 */
export function validateSmsBody(body: string): ValidationResult<string> {
  const result = validateString(body, { minLength: 1, maxLength: 1600, fieldName: 'SMS body' });
  if (!result.success) return result;
  
  // Basic sanitization - remove any script tags
  const sanitized = result.data!.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
  
  return { success: true, data: sanitized };
}

/**
 * Validate request body and return parsed JSON
 */
export async function parseAndValidateBody<T>(
  req: Request,
  validator: (body: any) => ValidationResult<T>
): Promise<ValidationResult<T>> {
  try {
    const body = await req.json();
    return validator(body);
  } catch (e) {
    return { success: false, error: 'Invalid JSON body' };
  }
}
