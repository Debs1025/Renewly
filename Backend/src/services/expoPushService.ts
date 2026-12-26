export const MAX_EXPO_SEND_CHUNK = 100;
export const MAX_EXPO_RECEIPT_CHUNK = 300;

export interface ExpoPushMessage {
  to: string;
  title: string;
  body: string;
  sound?: 'default' | null;
  data?: Record<string, unknown>;
}

export interface ExpoPushTicketOk {
  status: 'ok';
  id: string;
}

export interface ExpoPushTicketError {
  status: 'error';
  message: string;
  details?: {
    error?: string;
  };
}

export type ExpoPushTicket = ExpoPushTicketOk | ExpoPushTicketError;

export interface ExpoPushReceiptOk {
  status: 'ok';
}

export interface ExpoPushReceiptError {
  status: 'error';
  message: string;
  details?: {
    error?: string;
  };
}

export type ExpoPushReceipt = ExpoPushReceiptOk | ExpoPushReceiptError;

export interface ExpoPushClientOptions {
  apiUrl: string;
  accessToken?: string;
  fetchImpl?: typeof fetch;
}

export function chunkArray<T>(items: T[], chunkSize: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += chunkSize) {
    chunks.push(items.slice(i, i + chunkSize));
  }
  return chunks;
}

function buildExpoHeaders(accessToken?: string): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  if (accessToken) {
    headers['Authorization'] = `Bearer ${accessToken}`;
  }
  return headers;
}

export async function sendExpoPushMessages(
  messages: ExpoPushMessage[],
  options: ExpoPushClientOptions,
): Promise<ExpoPushTicket[]> {
  if (messages.length === 0) {
    return [];
  }

  const fetchFn = options.fetchImpl ?? fetch;
  const endpoint = `${options.apiUrl.replace(/\/+$/, '')}/send`;
  const headers = buildExpoHeaders(options.accessToken);
  const allTickets: ExpoPushTicket[] = [];

  for (const chunk of chunkArray(messages, MAX_EXPO_SEND_CHUNK)) {
    const response = await fetchFn(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(chunk),
    });

    if (!response.ok) {
      throw new Error(`Expo Push /send failed with HTTP ${response.status}`);
    }

    const json = (await response.json()) as { data?: ExpoPushTicket[] };
    const chunkTickets = json.data ?? [];
    allTickets.push(...chunkTickets);
  }

  return allTickets;
}

export async function fetchExpoPushReceipts(
  ticketIds: string[],
  options: ExpoPushClientOptions,
): Promise<Record<string, ExpoPushReceipt>> {
  if (ticketIds.length === 0) {
    return {};
  }

  const fetchFn = options.fetchImpl ?? fetch;
  const endpoint = `${options.apiUrl.replace(/\/+$/, '')}/getReceipts`;
  const headers = buildExpoHeaders(options.accessToken);
  const mergedReceipts: Record<string, ExpoPushReceipt> = {};

  for (const chunk of chunkArray(ticketIds, MAX_EXPO_RECEIPT_CHUNK)) {
    const response = await fetchFn(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({ ids: chunk }),
    });

    if (!response.ok) {
      throw new Error(`Expo Push /getReceipts failed with HTTP ${response.status}`);
    }

    const json = (await response.json()) as { data?: Record<string, ExpoPushReceipt> };
    if (json.data) {
      Object.assign(mergedReceipts, json.data);
    }
  }

  return mergedReceipts;
}
