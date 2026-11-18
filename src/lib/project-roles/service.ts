import { projectRoleSchema } from "./rules";
import { readProjectRoles, saveProjectRoleRecord } from "./repository";
export const loadProjectRoles = () => readProjectRoles();
export const saveProjectRole = (input: unknown, actorId: string) => saveProjectRoleRecord(projectRoleSchema.parse(input), actorId);
