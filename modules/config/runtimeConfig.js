/**
 * Runtime configuration validation.
 * Fails fast on missing/invalid critical environment variables.
 */

const SUPPORTED_PAYMENT_PROVIDERS = new Set(['stripe']);

function getNodeEnv() {
  return (process.env.NODE_ENV || 'development').trim().toLowerCase();
}

function isProd() {
  return getNodeEnv() === 'production';
}

function requireEnv(name, errors) {
  const value = process.env[name];
  if (!value || String(value).trim() === '') {
    errors.push(`Missing required environment variable: ${name}`);
  }
  return value;
}

function validateBaseUrl(baseUrl, errors) {
  if (!baseUrl) return;
  try {
    const parsed = new URL(baseUrl);
    if (isProd() && parsed.protocol !== 'https:') {
      errors.push('BASE_URL must use https in production');
    }
  } catch {
    errors.push('BASE_URL must be a valid absolute URL');
  }
}

function validatePaymentProvider(errors) {
  const provider = (process.env.PAYMENT_PROVIDER || 'stripe').trim().toLowerCase();
  if (!SUPPORTED_PAYMENT_PROVIDERS.has(provider)) {
    errors.push(
      `Unsupported PAYMENT_PROVIDER "${provider}". Supported: ${Array.from(SUPPORTED_PAYMENT_PROVIDERS).join(', ')}`
    );
  }

  // Provider-specific requirements
  if (provider === 'stripe') {
    if (isProd()) {
      requireEnv('STRIPE_SECRET_KEY', errors);
      requireEnv('STRIPE_WEBHOOK_SECRET', errors);
    }
  }

  return provider;
}

function validateRuntimeConfig() {
  const errors = [];

  requireEnv('DATABASE_URL', errors);
  if (isProd()) {
    requireEnv('COOKIE_SECRET', errors);
    const baseUrl = requireEnv('BASE_URL', errors);
    validateBaseUrl(baseUrl, errors);
  } else if (process.env.BASE_URL) {
    validateBaseUrl(process.env.BASE_URL, errors);
  }
  validatePaymentProvider(errors);

  if (errors.length) {
    const message = `Runtime configuration invalid:\n- ${errors.join('\n- ')}`;
    throw new Error(message);
  }

  return {
    nodeEnv: getNodeEnv(),
    paymentProvider: (process.env.PAYMENT_PROVIDER || 'stripe').trim().toLowerCase(),
  };
}

module.exports = {
  validateRuntimeConfig,
};
