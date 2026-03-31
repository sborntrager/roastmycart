/**
 * server.js - Express routing only.
 * Directs traffic to modules; business logic lives in modules.
 */
const express = require('express');
const path = require('path');
const cookieParser = require('cookie-parser');
const { validateRuntimeConfig } = require('./modules/config/runtimeConfig');

// Fail fast before loading route modules that may open DB connections.
validateRuntimeConfig();

const authRoutes = require('./modules/auth/routes');
const adminAuthRoutes = require('./modules/adminAuth/routes');
const adminKeyRoutes = require('./modules/keyManager/routes');
const adminPageRoutes = require('./modules/keyManager/pageRoutes');
const adminBackupRoutes = require('./modules/backup/routes');
const adminUserRoutes = require('./modules/adminUsers/routes');
const affiliateRoutes = require('./modules/affiliateManager/routes');
const affiliatePageRoutes = require('./modules/affiliateManager/pageRoutes');
const roastRoutes = require('./modules/roastPipeline/routes');
const memeRoutes = require('./modules/memeGenerator/routes');
const alternativeRoutes = require('./modules/alternativeFinder/routes');
const paymentRoutes = require('./modules/payment/routes');
const pageRoutes = require('./modules/pages/routes');
const maintenanceRoutes = require('./modules/maintenance/routes');
const { maintenanceMiddleware } = require('./modules/maintenance');
const moderationRoutes = require('./modules/moderation/routes');
const affiliateDashboardRoutes = require('./modules/affiliateDashboard/routes');
const { loadSession } = require('./modules/auth/middleware');

const app = express();
const port = process.env.PORT || 3000;

// Payment provider webhook - mounted before express.json() so raw body is preserved
// for signature verification by the active provider adapter.
app.post(
  '/api/payment/webhook',
  express.raw({ type: 'application/json' }),
  paymentRoutes.webhookHandler
);

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Load user session globally so req.user is available to downstream routes.
app.use(loadSession);

// Canonical host redirect.
app.use((req, res, next) => {
  if (req.hostname === 'www.roastmycart.com') {
    return res.redirect(301, `https://roastmycart.com${req.originalUrl}`);
  }
  next();
});

// Maintenance mode gate.
app.use(maintenanceMiddleware);

// Static assets
app.use(express.static(path.join(__dirname, 'public')));

// Health endpoint
app.get('/health', (req, res) => res.json({ status: 'healthy' }));

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/admin/auth', adminAuthRoutes);
app.use('/api/admin/keys', adminKeyRoutes);
app.use('/api/admin/users', adminUserRoutes);
app.use('/api/admin/affiliates', affiliateRoutes);
app.use('/api', roastRoutes);
app.use('/api', memeRoutes);
app.use('/api', alternativeRoutes);

// Admin pages (/admin takes priority over public page routes)
app.use('/admin', adminBackupRoutes);
app.use('/admin', adminPageRoutes);
app.use('/admin', affiliatePageRoutes);

// Role-specific dashboards
app.use(moderationRoutes);
app.use(affiliateDashboardRoutes);

// Maintenance routes
app.use(maintenanceRoutes);

// Payment routes
app.use(paymentRoutes);

// Public page routes (must be last)
app.use('/', pageRoutes);

app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});
