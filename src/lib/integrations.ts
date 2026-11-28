export type IntegrationStatus = {
  grok: boolean;
  github: boolean;
  demoMode: boolean;
};

export function integrationStatus(
  env: NodeJS.ProcessEnv = process.env,
): IntegrationStatus {
  const grok = Boolean(env.XAI_API_KEY);
  const app =
    Boolean(env.GITHUB_APP_ID) &&
    Boolean(env.GITHUB_PRIVATE_KEY) &&
    Boolean(env.GITHUB_INSTALLATION_ID);
  const github = Boolean(env.GITHUB_REPOSITORY) && (Boolean(env.GITHUB_TOKEN) || app);
  return { grok, github, demoMode: !grok };
}
