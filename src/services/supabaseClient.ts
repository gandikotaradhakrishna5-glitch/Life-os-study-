import type { BillingCycle, PaidPlanTier } from '../types';

function getSupabaseEnv(): { url: string; anonKey: string } | null {
  const rawUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const rawKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  const url = rawUrl?.trim().replace(/\/+$/, '') || '';
  const anonKey = rawKey?.trim() || '';
  if (!url || !anonKey) return null;
  return { url, anonKey };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseEnv() !== null;
}

async function supabaseRest(
  path: string,
  options: {
    method: 'GET' | 'POST' | 'PATCH';
    body?: unknown;
    prefer?: string;
  }
): Promise<boolean> {
  const env = getSupabaseEnv();
  if (!env) return false;

  try {
    const res = await fetch(`${env.url}/rest/v1/${path}`, {
      method: options.method,
      headers: {
        'Content-Type': 'application/json',
        apikey: env.anonKey,
        Authorization: `Bearer ${env.anonKey}`,
        ...(options.prefer ? { Prefer: options.prefer } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function syncSupabasePaymentSubmission(input: {
  planPurchased: PaidPlanTier;
  billingCycle?: BillingCycle;
  amountInr: number;
  gatewayOrderId: string;
  gatewayPaymentId: string;
  promoCode?: string;
}): Promise<boolean> {
  return supabaseRest('payments', {
    method: 'POST',
    prefer: 'return=minimal',
    body: {
      plan_purchased: input.planPurchased,
      billing_cycle: input.billingCycle || 'monthly',
      amount_inr: input.amountInr,
      promo_code: input.promoCode || '',
      payment_method: 'upi',
      gateway_order_id: input.gatewayOrderId,
      gateway_payment_id: input.gatewayPaymentId,
      status: 'pending',
    },
  });
}

export async function syncSupabasePaymentReview(input: {
  gatewayOrderId: string;
  status: 'paid' | 'failed';
}): Promise<boolean> {
  const encodedOrder = encodeURIComponent(input.gatewayOrderId);
  return supabaseRest(`payments?gateway_order_id=eq.${encodedOrder}`, {
    method: 'PATCH',
    prefer: 'return=minimal',
    body: {
      status: input.status,
    },
  });
}

export async function syncSupabasePaymentSettings(input: {
  upiId: string;
  merchantName: string;
}): Promise<boolean> {
  return supabaseRest('app_settings?id=eq.1', {
    method: 'PATCH',
    prefer: 'return=minimal',
    body: {
      upi_id: input.upiId,
      upi_merchant_name: input.merchantName,
    },
  });
}
