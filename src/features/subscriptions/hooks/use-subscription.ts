import { authClient } from "@/lib/auth-client";
import { useQuery } from "@tanstack/react-query";

export const useSubscription = () => {
  const { data: session, isPending } = authClient.useSession();

  return useQuery({
    queryKey: ["subscription", session?.user?.id],
    enabled: Boolean(session?.user?.id) && !isPending,
    retry: false,
    queryFn: async () => {
      const { data, error } = await authClient.customer.state();

      if (error) {
        return null;
      }

      return data;
    },
  });
};

export const useHasActiveSubscription = () => {
  const { data: customerState, isLoading, ...rest } = useSubscription();

  const hasActiveSubscription =
    customerState?.activeSubscriptions &&
    customerState.activeSubscriptions.length > 0;

  return {
    hasActiveSubscription,
    subscription: customerState?.activeSubscriptions?.[0],
    isLoading,
    ...rest,
  };
};

