/**
 * Page routes — mounts all page handlers.
 * In: Express app → Out: page routes registered
 */
const express = require('express');
const router = express.Router();
const { loadSession } = require('../auth/middleware');

const landing = require('./landing');
const results = require('./results');
const signin = require('./signin');
const signup = require('./signup');
const paywallPage = require('./paywallPage');
const account = require('./account');
const privacy = require('./privacy');
const terms = require('./terms');
const cookies = require('./cookies');
const refunds = require('./refunds');
const disclaimer = require('./disclaimer');

// Every page gets session loaded
router.use(loadSession);

router.get('/', landing.render);
router.get('/results', results.render);
router.get('/signin', signin.render);
router.get('/signup', signup.render);
router.get('/paywall', paywallPage.render);
router.get('/account', account.render);

// Legal pages
router.get('/privacy', privacy.render);
router.get('/terms', terms.render);
router.get('/cookies', cookies.render);
router.get('/refunds', refunds.render);
router.get('/disclaimer', disclaimer.render);

// Belt-and-suspenders: GET /signout destroys session and redirects home
router.get('/signout', async (req, res) => {
  const { deleteSession } = require('../auth/queries');
  const token = req.cookies?.session_token;
  if (token) await deleteSession(token).catch(() => {});
  res.clearCookie('session_token', { path: '/' });
  res.redirect('/');
});

module.exports = router;
