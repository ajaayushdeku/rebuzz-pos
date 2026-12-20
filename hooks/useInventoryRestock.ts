"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  fetchInventoryRestock,
  recordRestockReceipt,
  type InventoryRestockResponse,
  type RecordRestockReceiptInput,
} from "@/services/apiInventoryRestock.client";

export const inventoryRestockKeys = {
  all: ["inventory-restock"] as const,
  today: () => [...inventoryRestockKeys.all, "today"] as const,
};

export function useInventoryRestock() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: inventoryRestockKeys.today(),
    queryFn: () => fetchInventoryRestock(),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const refreshMutation = useMutation({
    mutationFn: () => fetchInventoryRestock(true),

    onSuccess: (data: InventoryRestockResponse) => {
      queryClient.setQueryData(inventoryRestockKeys.today(), data);
    },
  });

  const receiptMutation = useMutation({
    mutationFn: (input: RecordRestockReceiptInput) =>
      recordRestockReceipt(input),

    onSuccess: (result) => {
      queryClient.setQueryData<InventoryRestockResponse>(
        inventoryRestockKeys.today(),
        (previous) => {
          if (!previous) return previous;

          const existingProgress = previous.receiptProgress ?? [];

          const updatedProgress = existingProgress.some(
            (item) => item.stockUnitId === result.progress.stockUnitId,
          )
            ? existingProgress.map((item) =>
                item.stockUnitId === result.progress.stockUnitId
                  ? result.progress
                  : item,
              )
            : [...existingProgress, result.progress];

          return {
            ...previous,
            receiptProgress: updatedProgress,
          };
        },
      );
    },
  });

  const batchSummary = query.data?.batchSummary;

  return {
    ...query,

    refresh: refreshMutation.mutate,
    refreshAsync: refreshMutation.mutateAsync,
    isRefreshing: refreshMutation.isPending,
    refreshError: refreshMutation.error,

    recordReceipt: receiptMutation.mutate,
    recordReceiptAsync: receiptMutation.mutateAsync,
    isRecordingReceipt: receiptMutation.isPending,
    receiptError: receiptMutation.error,

    // Batch-generation status.
    batchSummary,
    hasPartialResults: batchSummary?.partial === true,
    hasFailedBatches: (batchSummary?.failed ?? 0) > 0,
  };
}
