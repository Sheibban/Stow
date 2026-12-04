import { z } from 'zod';
export const categories = ['electronics','appliance','vehicle','furniture','other'] as const;
export const statuses = ['active','sold','scrapped'] as const;
export const maintenanceTypes = ['service','insurance','puc','repair','filter_change','other'] as const;
export const labels = ['invoice','warranty_card','insurance','manual','photo'] as const;
const money = z.number().finite().nonnegative().max(999999999999.99).nullable();
const small = z.string().trim().max(180).nullable();
export const asset = z.object({
  name: z.string().trim().min(1).max(180),
  category: z.enum(categories),
  status: z.enum(statuses),
  location_id: z.uuid().nullable(),
  brand: small, model: small, serial_number: small,
  purchase_date: z.iso.date().nullable(), warranty_expiry: z.iso.date().nullable(),
  purchase_price: money,
  notes: z.string().max(10000).nullable(),
  specs: z.record(z.string().min(1).max(100), z.union([z.string().max(2000),z.number().finite(),z.boolean(),z.null()])),
}).strict();
export const maintenance = z.object({
  title: z.string().trim().min(1).max(180), type: z.enum(maintenanceTypes), date: z.iso.date(),
  cost: money, odometer_km: z.number().int().nonnegative().max(2147483647).nullable(),
  next_due_date: z.iso.date().nullable(), notes: z.string().max(10000).nullable(),
}).strict().refine(row => !row.next_due_date || row.next_due_date >= row.date, { message: 'Next due date must be on or after the entry date', path: ['next_due_date'] });
export function ownerDate(days = 0) {
  const date = new Date(Date.now() + days * 86400000);
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}
export function moneyText(value: number | null) {
  return value === null ? '—' : new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(value);
}
export const labelText = (value: string) => value.replace(/_/g, ' ').replace(/^./, first => first.toUpperCase());
