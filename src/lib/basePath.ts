/**
 * Prefixes an app-relative path with the deployment sub-path (e.g. "/chronos").
 *
 * Next.js adds basePath automatically for <Link>, router.push and redirect(),
 * but NOT for fetch(), plain <a href>, or URLs handed to Auth.js. Use this
 * helper for those cases.
 */
export function withBasePath(
  path: string,
  basePath: string = process.env.NEXT_PUBLIC_BASE_PATH ?? ""
): string {
  if (!path.startsWith("/")) {
    throw new Error(`withBasePath expects an absolute app path, received "${path}"`);
  }
  const normalizedBase = basePath.replace(/\/+$/, "");
  return `${normalizedBase}${path}`;
}
