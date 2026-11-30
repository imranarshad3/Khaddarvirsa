import 'server-only';

/**
 * Meta WhatsApp Cloud API client.
 *
 * Business-initiated messages (an order alert is one) must use a template that Meta has APPROVED;
 * free-form text is only allowed inside a 24-hour window opened by the recipient, so it is useless here.
 */

export type WaResult = { ok: true; id: string } | { ok: false; error: string };

export function whatsappConfig() {
  return {
    token: process.env.WHATSAPP_ACCESS_TOKEN || '',
    phoneId: process.env.WHATSAPP_PHONE_NUMBER_ID || '',
    wabaId: process.env.WHATSAPP_BUSINESS_ACCOUNT_ID || '',
    version: process.env.WHATSAPP_GRAPH_API_VERSION || 'v21.0',
    template: process.env.WHATSAPP_TEMPLATE_NAME || '',
    language: process.env.WHATSAPP_TEMPLATE_LANGUAGE || 'en_US',
  };
}

/** True when the API can be called at all. Having an approved template is a separate question. */
export const whatsappConfigured = () => {
  const c = whatsappConfig();
  return Boolean(c.token && c.phoneId);
};

/** E.164 digits, no '+': Meta rejects anything else. A local Pakistani 03xx number becomes 923xx. */
export function waNumber(raw: string): string {
  const d = (raw || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('0')) return '92' + d.replace(/^0+/, '');
  return d;
}

/** Meta rejects template parameters containing newlines, tabs or 4+ consecutive spaces, and caps them at 1024 chars. */
export function waParam(v: string | number): string {
  return String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, 1024) || '-';
}

function graphError(status: number, body: string): string {
  try {
    const e = JSON.parse(body)?.error;
    if (e) {
      const bits = [e.error_user_title, e.error_user_msg || e.message].filter(Boolean).join(': ');
      return `${bits || 'WhatsApp error'} (code ${e.code ?? status}${e.error_subcode ? '/' + e.error_subcode : ''})`;
    }
  } catch { /* not JSON: fall through to the raw body */ }
  return `WhatsApp HTTP ${status}: ${body.slice(0, 300)}`;
}

/** Sends an approved template message. Never throws; the caller logs the result. */
export async function sendTemplate(to: string, template: string, language: string, params: string[]): Promise<WaResult> {
  const c = whatsappConfig();
  if (!c.token || !c.phoneId) return { ok: false, error: 'WHATSAPP_ACCESS_TOKEN or WHATSAPP_PHONE_NUMBER_ID is not set on the server.' };
  const number = waNumber(to);
  if (number.length < 8) return { ok: false, error: 'No valid WhatsApp number is saved. Use the full international number, e.g. 923001234567.' };
  if (!template) return { ok: false, error: 'WHATSAPP_TEMPLATE_NAME is not set on the server.' };

  const body = {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: number,
    type: 'template',
    template: {
      name: template,
      language: { code: language || 'en_US' },
      ...(params.length ? { components: [{ type: 'body', parameters: params.map((text) => ({ type: 'text', text })) }] } : {}),
    },
  };

  try {
    const res = await fetch(`https://graph.facebook.com/${c.version}/${c.phoneId}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${c.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const text = await res.text();
    if (!res.ok) return { ok: false, error: graphError(res.status, text) };
    const id = JSON.parse(text)?.messages?.[0]?.id;
    return { ok: true, id: id || 'sent' };
  } catch (e) {
    return { ok: false, error: `WhatsApp network error: ${(e as Error).message}` };
  }
}
