import { memberTaskGrantsQuerySchema, setMemberTaskGrantsSchema } from "./grantRules";
import { readMemberTaskGrants, replaceMemberTaskGrants } from "./grantRepository";

export function loadMemberTaskGrants(input: unknown) {
  const { allocationId } = memberTaskGrantsQuerySchema.parse(input);
  return readMemberTaskGrants(allocationId);
}

export function saveMemberTaskGrants(input: unknown, actorId: string) {
  const { allocationId, taskIds } = setMemberTaskGrantsSchema.parse(input);
  return replaceMemberTaskGrants(allocationId, taskIds, actorId);
}
