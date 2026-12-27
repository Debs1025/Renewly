import {
  QueryClient,
  focusManager,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { AppState, type AppStateStatus, Platform } from 'react-native';
import type {
  CancelSubscriptionBody,
  CreatePaymentSourceBody,
  CreateSimCardBody,
  CreateSubscriptionBody,
  ListSubscriptionsQuery,
  MarkPaidBody,
  RegisterDeviceBody,
  UpdatePaymentSourceBody,
  UpdateProfileBody,
  UpdateSimCardBody,
  UpdateSubscriptionBody,
} from '../types/api';
import { isApiClientError } from './client';
import { api } from './endpoints';

const NON_RETRYABLE_STATUSES = new Set([400, 401, 403, 404, 409, 422]);

function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (failureCount >= 3) {
    return false;
  }
  if (isApiClientError(error)) {
    if (error.isNetworkError || error.status >= 500 || error.status === 429) {
      return true;
    }
    return !NON_RETRYABLE_STATUSES.has(error.status);
  }
  return true;
}

export function createAppQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: shouldRetryQuery,
        retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 8000),
        staleTime: 60_000,
        gcTime: 10 * 60_000,
        refetchOnReconnect: true,
        refetchOnWindowFocus: true,
      },
      mutations: {
        retry: false,
      },
    },
  });
}

let isFocusManagerAttached = false;

/**
 * Connects TanStack Query's focusManager to React Native AppState so returning
 * to the foreground automatically refreshes countdown timelines and burn totals.
 */
export function attachQueryFocusManager(): void {
  if (isFocusManagerAttached || Platform.OS === 'web') {
    return;
  }
  isFocusManagerAttached = true;

  AppState.addEventListener('change', (status: AppStateStatus) => {
    focusManager.setFocused(status === 'active');
  });
}

export const queryKeys = {
  bootstrap: ['config', 'bootstrap'] as const,
  profile: ['profile'] as const,
  dashboard: ['dashboard', 'summary'] as const,
  subscriptions: (query?: ListSubscriptionsQuery) => ['subscriptions', query ?? {}] as const,
  subscriptionsAll: ['subscriptions'] as const,
  subscription: (id: string) => ['subscriptions', 'detail', id] as const,
  simCards: ['sim-cards'] as const,
  simCard: (id: string) => ['sim-cards', 'detail', id] as const,
  paymentSources: ['payment-sources'] as const,
};

export function useBootstrapQuery(enabled = true) {
  return useQuery({
    queryKey: queryKeys.bootstrap,
    queryFn: () => api.getBootstrapConfig(),
    enabled,
    staleTime: 15 * 60_000,
    gcTime: 60 * 60_000,
  });
}

export function useProfileQuery(enabled = true) {
  return useQuery({
    queryKey: queryKeys.profile,
    queryFn: () => api.getProfile(),
    enabled,
    staleTime: 2 * 60_000,
  });
}

export function useDashboardQuery(enabled = true) {
  return useQuery({
    queryKey: queryKeys.dashboard,
    queryFn: () => api.getDashboardSummary(),
    enabled,
    staleTime: 30_000,
  });
}

export function useSubscriptionsQuery(query?: ListSubscriptionsQuery, enabled = true) {
  return useQuery({
    queryKey: queryKeys.subscriptions(query),
    queryFn: () => api.getSubscriptions(query),
    enabled,
  });
}

export function useSubscriptionQuery(id: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.subscription(id),
    queryFn: () => api.getSubscription(id),
    enabled: enabled && Boolean(id),
  });
}

export function useSimCardsQuery(enabled = true) {
  return useQuery({
    queryKey: queryKeys.simCards,
    queryFn: () => api.getSimCards(),
    enabled,
  });
}

export function useSimCardQuery(id: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.simCard(id),
    queryFn: () => api.getSimCard(id),
    enabled: enabled && Boolean(id),
  });
}

export function usePaymentSourcesQuery(enabled = true) {
  return useQuery({
    queryKey: queryKeys.paymentSources,
    queryFn: () => api.getPaymentSources(),
    enabled,
  });
}

export function useUpdateProfileMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: UpdateProfileBody) => api.updateProfile(body),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.profile, updated);
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
    },
  });
}

export function useRegisterDeviceMutation() {
  return useMutation({
    mutationFn: (body: RegisterDeviceBody) => api.registerDevice(body),
  });
}

export function useCreateSubscriptionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateSubscriptionBody) => api.createSubscription(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.subscriptionsAll });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
    },
  });
}

export function useUpdateSubscriptionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateSubscriptionBody }) =>
      api.updateSubscription(id, body),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.subscription(updated.id), updated);
      void queryClient.invalidateQueries({ queryKey: queryKeys.subscriptionsAll });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
    },
  });
}

export function useDeleteSubscriptionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.deleteSubscription(id),
    onSuccess: (_data, id) => {
      queryClient.removeQueries({ queryKey: queryKeys.subscription(id) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.subscriptionsAll });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
    },
  });
}

export function useMarkSubscriptionPaidMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: MarkPaidBody }) =>
      api.markSubscriptionPaid(id, body),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.subscription(updated.id), updated);
      void queryClient.invalidateQueries({ queryKey: queryKeys.subscriptionsAll });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
    },
  });
}

export function useCancelSubscriptionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body?: CancelSubscriptionBody }) =>
      api.cancelSubscription(id, body),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.subscription(updated.id), updated);
      void queryClient.invalidateQueries({ queryKey: queryKeys.subscriptionsAll });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
    },
  });
}

export function useCreateSimCardMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateSimCardBody) => api.createSimCard(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.simCards });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
    },
  });
}

export function useUpdateSimCardMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateSimCardBody }) =>
      api.updateSimCard(id, body),
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.simCard(updated.id), updated);
      void queryClient.invalidateQueries({ queryKey: queryKeys.simCards });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
    },
  });
}

export function useDeleteSimCardMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.deleteSimCard(id),
    onSuccess: (_data, id) => {
      queryClient.removeQueries({ queryKey: queryKeys.simCard(id) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.simCards });
      void queryClient.invalidateQueries({ queryKey: queryKeys.subscriptionsAll });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
    },
  });
}

export function useCreatePaymentSourceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreatePaymentSourceBody) => api.createPaymentSource(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.paymentSources });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
    },
  });
}

export function useUpdatePaymentSourceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdatePaymentSourceBody }) =>
      api.updatePaymentSource(id, body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.paymentSources });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
    },
  });
}

export function useDeletePaymentSourceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.deletePaymentSource(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.paymentSources });
      void queryClient.invalidateQueries({ queryKey: queryKeys.subscriptionsAll });
      void queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
    },
  });
}
