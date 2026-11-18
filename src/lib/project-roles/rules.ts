import { z } from "zod";

export const projectRoleSchema = z.object({
  id: z.string().min(1).optional(),
  name: z.string().trim().min(2, "Role name must be at least 2 characters.").max(100),
  description: z.string().trim().max(1000).optional(),
  isActive: z.boolean(),
});

export type ProjectRoleInput = z.infer<typeof projectRoleSchema>;

export interface EnrichedProjectRole {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  createdAt?: string | Date;
  updatedAt?: string | Date;
  _count?: {
    members: number;
    billingRates: number;
  };
}
