export const OS_ORIGIN = "https://hanabok-os.kim130727.workers.dev";

export function osAppUrl(route: string): string | undefined {
  if (route === "hanabok://os") {
    return `${OS_ORIGIN}/`;
  }
  const match = /^(?:hanabok:\/\/app\/(office|erp|members|approval)|https:\/\/(office|erp|members|approval)\.hanabok\.kr)\/?$/.exec(route);
  if (!match) return;
  const id = match[1] || match[2];
  const moduleId = id === "approval" ? "erp" : id;
  return `${OS_ORIGIN}/login?module=${moduleId}`;
}
