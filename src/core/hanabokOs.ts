export const OS_ORIGIN = "https://hanabok-os.kim130727.workers.dev";

export function osAppUrl(route: string, churchId: string): string | undefined {
  const match = /^(?:hanabok:\/\/app\/(office|erp|members|approval)|https:\/\/(office|erp|members|approval)\.hanabok\.kr)\/?$/.exec(route);
  if (!match) return;
  const id = match[1] || match[2];
  const moduleId = id === "approval" ? "erp" : id;
  return /^[a-z0-9][a-z0-9-]{1,47}$/.test(churchId)
    ? `${OS_ORIGIN}/c/${churchId}/${moduleId}`
    : `${OS_ORIGIN}/login?module=${moduleId}`;
}
