import 'dotenv/config';

const configuredBaseUrl = process.env.BASE_URL?.trim();

if (!configuredBaseUrl) {
  throw new Error('BASE_URL is required. Set it in .env or in the process environment.');
}

export const environment = {
  baseUrl: configuredBaseUrl,
};
