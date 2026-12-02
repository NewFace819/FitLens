import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createAskFitLensServer } from './ask-fitlens.mjs';

const dotenv = fileURLToPath(new URL('./.env', import.meta.url));
if (existsSync(dotenv)) process.loadEnvFile(dotenv);

function setting(name, fallback, maximum) {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isInteger(value) || value < 1 || value > maximum) {
    throw new Error(`Invalid ${name}.`);
  }
  return value;
}

const server = createAskFitLensServer({
  apiKey: process.env.GEMINI_API_KEY?.trim(),
  model: process.env.GEMINI_MODEL?.trim(),
  allowTrainingContext: process.env.FITLENS_ALLOW_TRAINING_CONTEXT === 'true',
  maxInFlight: setting('FITLENS_MAX_IN_FLIGHT', 2, 8),
  maxRequestsPerMinute: setting('FITLENS_MAX_REQUESTS_PER_MINUTE', 12, 600),
});
server.listen(8787, '127.0.0.1', () => {
  console.log('Ask FitLens preview listening on 127.0.0.1:8787');
});
