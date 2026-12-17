// Vercel serverless function: every request is rewritten here (see vercel.json).
module.exports = require('../dist/serverless.js').default;
