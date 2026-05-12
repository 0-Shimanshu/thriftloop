export class IntegrationConfigError extends Error {
  constructor(integration, missing = []) {
    super(`${integration} API is not configured. Set ${missing.join(', ')} in server/.env.`);
    this.status = 503;
    this.code = `${integration.toUpperCase()}_NOT_CONFIGURED`;
    this.integration = integration;
    this.missing = missing;
  }
}

export const missingEnv = (keys, env = process.env) => (
  keys.filter((key) => {
    const value = String(env[key] || '').trim();
    return !value || /^(your_|mock_|missing|example|rzp_test_x+)/i.test(value);
  })
);

export const requireEnv = (integration, keys, env = process.env) => {
  const missing = missingEnv(keys, env);
  if (missing.length) throw new IntegrationConfigError(integration, missing);
};

export const isIntegrationConfigError = (error) => error instanceof IntegrationConfigError || error?.status === 503;
