-- People who can be chosen as a project's Project Manager or Delivery Manager.
ALTER TABLE "User" ADD COLUMN "canManageProjects" BOOLEAN NOT NULL DEFAULT false;

-- Starting list, by job title. Individuals are adjusted on the Users page afterwards.
UPDATE "User" AS u SET "canManageProjects" = true
FROM "Designation" AS d
WHERE d."id" = u."designationId"
  AND d."name" IN (
    'Project Manager',
    'Senior Project Manager',
    'Delivery Manager',
    'Senior Delivery Manager',
    'Lead',
    'Senior Lead',
    'Senior Technical Lead'
  );
