/**
 * Migration: Add Stripe subscription tracking + webhook idempotency.
 * - users.stripe_subscription_id: stores the Stripe subscription ID for recurring billing
 * - payments.stripe_event_id: Stripe webhook event ID for dedup
 * - Partial unique indexes on stripe_session_id and stripe_event_id (non-null only)
 *   so duplicate webhook deliveries are rejected at the DB level.
 */
module.exports = {
  name: 'add_stripe_subscription_and_idempotency',
  up: async (client) => {
    // Store Stripe subscription ID on users so we can cancel it via API
    await client.query(
      `ALTER TABLE users ADD COLUMN IF NOT EXISTS stripe_subscription_id VARCHAR(255)`
    );

    // Add stripe_event_id column to payments for webhook idempotency
    await client.query(
      `ALTER TABLE payments ADD COLUMN IF NOT EXISTS stripe_event_id VARCHAR(255)`
    );

    // Partial unique index on stripe_session_id — prevents double-grants for same session
    await client.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS payments_stripe_session_id_unique
      ON payments (stripe_session_id)
      WHERE stripe_session_id IS NOT NULL
    `);

    // Partial unique index on stripe_event_id — prevents double-grants on duplicate webhook delivery
    await client.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS payments_stripe_event_id_unique
      ON payments (stripe_event_id)
      WHERE stripe_event_id IS NOT NULL
    `);
  },
  down: async (client) => {
    await client.query(`DROP INDEX IF EXISTS payments_stripe_event_id_unique`);
    await client.query(`DROP INDEX IF EXISTS payments_stripe_session_id_unique`);
    await client.query(`ALTER TABLE payments DROP COLUMN IF EXISTS stripe_event_id`);
    await client.query(`ALTER TABLE users DROP COLUMN IF EXISTS stripe_subscription_id`);
  }
};
