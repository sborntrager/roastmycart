/**
 * Payment provider registry.
 * Keeps Stripe as the default while giving us a clean seam for future providers.
 */

const PROVIDERS = {
  stripe: () => require('./providers/stripeProvider'),
};

function getActivePaymentProviderName() {
  return (process.env.PAYMENT_PROVIDER || 'stripe').trim().toLowerCase();
}

function getPaymentProvider() {
  const providerName = getActivePaymentProviderName();
  const loader = PROVIDERS[providerName];
  if (!loader) {
    throw new Error(
      `Unsupported payment provider "${providerName}". Supported providers: ${Object.keys(PROVIDERS).join(', ')}`
    );
  }
  return loader();
}

module.exports = {
  getPaymentProvider,
  getActivePaymentProviderName,
  SUPPORTED_PAYMENT_PROVIDERS: Object.freeze(Object.keys(PROVIDERS)),
};

