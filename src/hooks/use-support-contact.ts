import { useQuery } from "@tanstack/react-query";

import { getSupportContact, type SupportContact } from "#/lib/api/public-controller";

/** Rabotka's contact (email, phone), as admins set it; `initial` is what the server read. */
export function useSupportContact(initial?: SupportContact) {
  return useQuery({
    queryKey: ["support-contact"],
    queryFn: getSupportContact,
    initialData: initial,
    staleTime: 60 * 60 * 1000,
  });
}
