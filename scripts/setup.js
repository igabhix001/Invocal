#!/usr/bin/env node
/**
 * INVOCAL CRM - Automated Setup Script
 * Cross-platform Node.js setup script
 * Usage: npm run setup
 */

import { execSync, spawn } from 'child_process';
import { readFileSync, existsSync, copyFileSync } from 'fs';
import { resolve } from 'path';

const colors = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function exec(command, options = {}) {
  try {
    return execSync(command, { stdio: 'inherit', ...options });
  } catch (error) {
    return null;
  }
}

function loadEnv() {
  const envPath = resolve(process.cwd(), '.env');
  if (!existsSync(envPath)) {
    return {};
  }
  
  const env = {};
  const content = readFileSync(envPath, 'utf-8');
  content.split('\n').forEach(line => {
    const match = line.match(/^\s*([^#][^=]+)=(.*)$/);
    if (match) {
      env[match[1].trim()] = match[2].trim();
    }
  });
  return env;
}

async function main() {
  log('\n============================================', 'cyan');
  log('  INVOCAL CRM - Automated Setup', 'cyan');
  log('============================================\n', 'cyan');

  // Step 1: Check/create .env
  log('[1/6] Checking environment configuration...', 'yellow');
  if (!existsSync('.env')) {
    if (existsSync('.env.example')) {
      copyFileSync('.env.example', '.env');
      log('      Created .env from .env.example', 'green');
      log('      Please edit .env with your API keys, then run this script again.', 'red');
      process.exit(1);
    } else {
      log('      ERROR: .env.example not found!', 'red');
      process.exit(1);
    }
  }
  
  const env = loadEnv();
  log('      Environment loaded!', 'green');

  // Check required variables
  const required = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY'];
  const missing = required.filter(key => !env[key] || env[key].includes('your-project'));
  
  if (missing.length > 0) {
    log('      ERROR: Missing required environment variables:', 'red');
    missing.forEach(key => log(`        - ${key}`, 'red'));
    log('      Please edit .env and add these values.', 'red');
    process.exit(1);
  }

  // Step 2: Install dependencies
  log('\n[2/6] Installing dependencies...', 'yellow');
  exec('npm install');
  log('      Done!', 'green');

  // Step 3: Check Supabase CLI
  log('\n[3/6] Checking Supabase CLI...', 'yellow');
  try {
    execSync('supabase --version', { stdio: 'pipe' });
    log('      Supabase CLI ready!', 'green');
  } catch {
    log('      Installing Supabase CLI...', 'yellow');
    exec('npm install -g supabase');
  }

  // Step 4: Link to Supabase project
  log('\n[4/6] Linking to Supabase project...', 'yellow');
  const projectRef = env.VITE_SUPABASE_URL
    .replace('https://', '')
    .replace('.supabase.co', '');
  
  log(`      Project: ${projectRef}`, 'cyan');
  log('      You may need to run: supabase login', 'yellow');
  
  exec(`supabase link --project-ref ${projectRef}`);
  log('      Done!', 'green');

  // Step 5: Run migrations
  log('\n[5/6] Running database migrations...', 'yellow');
  exec('supabase db push');
  log('      Done!', 'green');

  // Step 6: Set secrets
  log('\n[6/6] Setting Supabase Edge Function secrets...', 'yellow');
  
  const secretKeys = [
    'RETELL_API_KEY',
    'RETELL_AGENT_ID',
    'TWILIO_ACCOUNT_SID',
    'TWILIO_AUTH_TOKEN',
    'TWILIO_PHONE_NUMBER',
    'RESEND_API_KEY',
    'LOVABLE_API_KEY',
    'ALLOWED_ORIGINS',
  ];
  
  const secrets = secretKeys
    .filter(key => env[key] && !env[key].startsWith('your_') && !env[key].includes('+1234'))
    .map(key => `${key}=${env[key]}`)
    .join(' ');
  
  if (secrets) {
    exec(`supabase secrets set ${secrets}`);
    log('      Secrets set!', 'green');
  } else {
    log('      No secrets to set (all values are placeholders)', 'yellow');
  }

  // Deploy Edge Functions
  log('\n[BONUS] Deploying Edge Functions...', 'yellow');
  exec('supabase functions deploy --no-verify-jwt');
  log('      Done!', 'green');

  log('\n============================================', 'green');
  log('  Setup Complete!', 'green');
  log('============================================\n', 'green');
  
  log('Next steps:', 'cyan');
  log('  1. Start dev server:  npm run dev');
  log('  2. Open browser:      http://localhost:8080');
  log('  3. Create account and start using INVOCAL!\n');
}

main().catch(console.error);
