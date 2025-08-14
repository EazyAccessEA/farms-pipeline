import { z } from "zod";
export const Listing = z.object({
  id: z.string().uuid(),
  name: z.string().min(2),
  address: z.string().min(5),
  postcode: z.string().min(3),
  lat: z.number().gte(-90).lte(90),
  lng: z.number().gte(-180).lte(180),
  record_status: z.enum(["draft","needs_review","verified","rejected"])
});
export type ListingInput = z.infer<typeof Listing>;
