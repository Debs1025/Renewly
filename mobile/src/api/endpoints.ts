import type {
  BootstrapConfig,
  CancelSubscriptionBody,
  CreatePaymentSourceBody,
  CreateSimCardBody,
  CreateSubscriptionBody,
  DashboardSummary,
  DeviceRecord,
  ListSubscriptionsQuery,
  MarkPaidBody,
  PaymentSource,
  RegisterDeviceBody,
  SimCard,
  Subscription,
  UpdateDeviceBody,
  UpdatePaymentSourceBody,
  UpdateProfileBody,
  UpdateSimCardBody,
  UpdateSubscriptionBody,
  UserProfile,
} from '../types/api';
import { apiRequest } from './client';

function buildQueryString(params: Record<string, string | undefined>): string {
  const entries = Object.entries(params).filter(
    (entry): entry is [string, string] => typeof entry[1] === 'string' && entry[1].length > 0,
  );
  if (entries.length === 0) {
    return '';
  }
  const search = entries
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&');
  return `?${search}`;
}

export const api = {
  getBootstrapConfig(): Promise<BootstrapConfig> {
    return apiRequest<BootstrapConfig>('/config/bootstrap');
  },

  getProfile(): Promise<UserProfile> {
    return apiRequest<UserProfile>('/profile');
  },

  updateProfile(body: UpdateProfileBody): Promise<UserProfile> {
    return apiRequest<UserProfile>('/profile', { method: 'PUT', body });
  },

  registerDevice(body: RegisterDeviceBody): Promise<DeviceRecord> {
    return apiRequest<DeviceRecord>('/devices', { method: 'POST', body });
  },

  updateDevice(deviceInstallId: string, body: UpdateDeviceBody): Promise<DeviceRecord> {
    return apiRequest<DeviceRecord>(`/devices/${encodeURIComponent(deviceInstallId)}`, {
      method: 'PUT',
      body,
    });
  },

  deactivateDevice(deviceInstallId: string): Promise<void> {
    return apiRequest<void>(`/devices/${encodeURIComponent(deviceInstallId)}`, {
      method: 'DELETE',
    });
  },

  getPaymentSources(): Promise<PaymentSource[]> {
    return apiRequest<PaymentSource[]>('/payment-sources');
  },

  createPaymentSource(body: CreatePaymentSourceBody): Promise<PaymentSource> {
    return apiRequest<PaymentSource>('/payment-sources', { method: 'POST', body });
  },

  updatePaymentSource(id: string, body: UpdatePaymentSourceBody): Promise<PaymentSource> {
    return apiRequest<PaymentSource>(`/payment-sources/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body,
    });
  },

  deletePaymentSource(id: string): Promise<void> {
    return apiRequest<void>(`/payment-sources/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  getSimCards(): Promise<SimCard[]> {
    return apiRequest<SimCard[]>('/sim-cards');
  },

  getSimCard(id: string): Promise<SimCard> {
    return apiRequest<SimCard>(`/sim-cards/${encodeURIComponent(id)}`);
  },

  createSimCard(body: CreateSimCardBody): Promise<SimCard> {
    return apiRequest<SimCard>('/sim-cards', { method: 'POST', body });
  },

  updateSimCard(id: string, body: UpdateSimCardBody): Promise<SimCard> {
    return apiRequest<SimCard>(`/sim-cards/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body,
    });
  },

  deleteSimCard(id: string): Promise<void> {
    return apiRequest<void>(`/sim-cards/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  getSubscriptions(query?: ListSubscriptionsQuery): Promise<Subscription[]> {
    const qs = query
      ? buildQueryString({
          status: query.status,
          deadline_mode: query.deadline_mode,
          sim_card_id: query.sim_card_id,
        })
      : '';
    return apiRequest<Subscription[]>(`/subscriptions${qs}`);
  },

  getSubscription(id: string): Promise<Subscription> {
    return apiRequest<Subscription>(`/subscriptions/${encodeURIComponent(id)}`);
  },

  createSubscription(body: CreateSubscriptionBody): Promise<Subscription> {
    return apiRequest<Subscription>('/subscriptions', { method: 'POST', body });
  },

  updateSubscription(id: string, body: UpdateSubscriptionBody): Promise<Subscription> {
    return apiRequest<Subscription>(`/subscriptions/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body,
    });
  },

  deleteSubscription(id: string): Promise<void> {
    return apiRequest<void>(`/subscriptions/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  markSubscriptionPaid(id: string, body: MarkPaidBody): Promise<Subscription> {
    return apiRequest<Subscription>(`/subscriptions/${encodeURIComponent(id)}/mark-paid`, {
      method: 'POST',
      body,
    });
  },

  cancelSubscription(id: string, body: CancelSubscriptionBody = {}): Promise<Subscription> {
    return apiRequest<Subscription>(`/subscriptions/${encodeURIComponent(id)}/cancel`, {
      method: 'POST',
      body,
    });
  },

  getDashboardSummary(): Promise<DashboardSummary> {
    return apiRequest<DashboardSummary>('/dashboard/summary');
  },
};
