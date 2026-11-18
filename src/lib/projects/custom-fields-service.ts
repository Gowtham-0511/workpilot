import type { Prisma } from "../../generated/prisma";
import { customFieldsSchema } from "../custom-fields";
import { replaceProjectCustomFields } from "./repository";

export async function saveProjectCustomFields(tx: Prisma.TransactionClient, projectId: string, input: unknown, userId: string) {
  if (input === undefined) return;
  await replaceProjectCustomFields(tx, projectId, customFieldsSchema.parse(input), userId);
}
