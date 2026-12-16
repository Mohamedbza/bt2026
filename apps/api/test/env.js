process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || 'postgresql://bt:bt@localhost:5433/business_titans_test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-0123456789';
process.env.DATA_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString('base64');
process.env.MIN_WITHDRAWAL = '500';
// Keep tests off the real R2 buckets (dotenv won't override variables that are already set).
process.env.R2_ACCOUNT_ID = '';
process.env.R2_ACCESS_KEY_ID = '';
process.env.R2_SECRET_ACCESS_KEY = '';
