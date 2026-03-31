/**
 * Stripe payment provider adapter.
 * Contract is intentionally provider-shaped so additional providers can be added later.
 */

const Stripe = require('stripe');

const VALID_PLANS = new Set(['fivepack', 'unlimited']);

let stripeClient = null;

function getStripeClient() {
  if (stripeClient) return stripeClient;
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    throw new Error('STRIPE_SECRET_KEY is not configured');
  }
  stripeClient = new Stripe(secretKey);
  return stripeClient;
}

function assertValidPlan(plan) {
  if (!VALID_PLANS.has(plan)) {
    throw new Error(`Invalid plan "${plan}"`);
  }
}

function getLineItemsForPlan(plan) {
  assertValidPlan(plan);

  if (plan === 'fivepack') {
    const priceId = process.env.STRIPE_PRICE_ID_FIVEPACK;
    if (priceId) {
      return [{ price: priceId, quantity: 1 }];
    }
    return [
      {
        price_data: {
          currency: 'usd',
          product_data: {
            name: '5 Roast Credits',
            description: 'Unlock 5 additional roasts on Roast My Cart.',
          },
          unit_amount: 100, // $1.00
        },
        quantity: 1,
      },
    ];
  }

  const unlimitedPriceId = process.env.STRIPE_PRICE_ID_UNLIMITED;
  if (unlimitedPriceId) {
    return [{ price: unlimitedPriceId, quantity: 1 }];
  }
  return [
    {
      price_data: {
        currency: 'usd',
        product_data: {
          name: 'Unlimited Roasts',
          description: 'Unlimited roasts every month on Roast My Cart.',
        },
        unit_amount: 500, // $5.00/mo
        recurring: { interval: 'month' },
      },
      quantity: 1,
    },
  ];
}

async function createCheckoutSession({ plan, userId, userEmail, baseUrl }) {
  assertValidPlan(plan);
  if (!Number.isInteger(userId)) {
    throw new Error('Invalid userId for checkout');
  }
  if (!baseUrl) {
    throw new Error('baseUrl is required for checkout');
  }

  const stripe = getStripeClient();
  const isFivepack = plan === 'fivepack';

  const session = await stripe.checkout.sessions.create({
    mode: isFivepack ? 'payment' : 'subscription',
    payment_method_types: ['card'],
    line_items: getLineItemsForPlan(plan),
    metadata: {
      userId: String(userId),
      plan,
    },
    success_url: `${baseUrl}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${baseUrl}/?payment=cancelled`,
    customer_email: userEmail || undefined,
  });

  return {
    checkoutUrl: session.url,
    sessionId: session.id,
  };
}

function constructWebhookEvent({ rawBody, signature, headers }) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    throw new Error('STRIPE_WEBHOOK_SECRET is not configured');
  }
  const sig = signature || (headers && headers['stripe-signature']);
  if (!sig) {
    throw new Error('Missing Stripe signature header');
  }
  const stripe = getStripeClient();
  return stripe.webhooks.constructEvent(rawBody, sig, webhookSecret);
}

function getWebhookEventType(event) {
  if (event.type === 'checkout.session.completed') return 'checkout.completed';
  if (event.type === 'customer.subscription.deleted') return 'subscription.deleted';
  return 'unhandled';
}

function getCheckoutCompletedData(event) {
  const session = event && event.data && event.data.object;
  const metadata = session && session.metadata;
  const userIdInt = parseInt(metadata && metadata.userId, 10);
  const plan = metadata && metadata.plan;

  if (!Number.isInteger(userIdInt) || !VALID_PLANS.has(plan)) {
    throw new Error('Invalid checkout metadata in Stripe event');
  }

  return {
    userId: userIdInt,
    plan,
    sessionId: session.id,
    eventId: event.id,
    subscriptionId: plan === 'unlimited' ? session.subscription || null : null,
  };
}

function getSubscriptionDeletedData(event) {
  const subscription = event && event.data && event.data.object;
  if (!subscription || !subscription.id) {
    throw new Error('Missing Stripe subscription ID in webhook payload');
  }
  return {
    subscriptionId: subscription.id,
    eventId: event.id,
  };
}

async function cancelSubscription(subscriptionId) {
  if (!subscriptionId) {
    throw new Error('subscriptionId is required');
  }
  const stripe = getStripeClient();
  return stripe.subscriptions.cancel(subscriptionId);
}

function isMissingSubscriptionError(err) {
  return !!(err && err.code === 'resource_missing');
}

module.exports = {
  name: 'stripe',
  supportsSubscriptions: true,
  createCheckoutSession,
  constructWebhookEvent,
  getWebhookEventType,
  getCheckoutCompletedData,
  getSubscriptionDeletedData,
  cancelSubscription,
  isMissingSubscriptionError,
};
