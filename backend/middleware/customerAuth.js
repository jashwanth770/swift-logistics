const crypto = require('crypto');

const TOKEN_SECRET = process.env.TOKEN_SECRET || 'dev-only-change-in-production';

function createCustomerToken(customer) {
  const payload = {
    role: 'customer',
    customerId: customer.id,
    mobile: customer.mobile,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000, // 7 days
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', TOKEN_SECRET)
    .update(`customer:${encoded}`)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyCustomerToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) {
    return null;
  }
  const [encoded, sig] = token.split('.');
  const expectedSig = crypto
    .createHmac('sha256', TOKEN_SECRET)
    .update(`customer:${encoded}`)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (payload.role !== 'customer' || payload.exp <= Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

function requireCustomer(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const payload = verifyCustomerToken(token);
  if (!payload) {
    return res.status(401).json({ error: 'Please log in to your customer account.' });
  }
  req.customerAuth = payload;
  next();
}

function optionalCustomer(req, _res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  req.customerAuth = verifyCustomerToken(token);
  next();
}

module.exports = {
  createCustomerToken,
  verifyCustomerToken,
  requireCustomer,
  optionalCustomer,
};
