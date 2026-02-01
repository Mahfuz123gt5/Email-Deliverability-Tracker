import { useMutation } from "@tanstack/react-query";
import { api } from "@shared/routes";
import { type SingleVerifyRequest, type BulkVerifyRequest } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

// POST /api/verify/single
export function useSingleVerify() {
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (data: SingleVerifyRequest) => {
      // Validate locally first using the schema from routes
      const validated = api.verify.single.input.parse(data);
      
      const res = await apiRequest(
        api.verify.single.method,
        api.verify.single.path,
        validated
      );
      return api.verify.single.responses[200].parse(await res.json());
    },
    onError: (error: Error) => {
      toast({
        title: "Verification Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}

// POST /api/verify/bulk
export function useBulkVerify() {
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (data: BulkVerifyRequest) => {
      const validated = api.verify.bulk.input.parse(data);
      
      const res = await apiRequest(
        api.verify.bulk.method,
        api.verify.bulk.path,
        validated
      );
      return api.verify.bulk.responses[200].parse(await res.json());
    },
    onError: (error: Error) => {
      toast({
        title: "Bulk Verification Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}
