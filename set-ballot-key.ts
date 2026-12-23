// Run: npx tsx set-ballot-key.ts <election-id>
// Creates a new signing key and writes it into .env.local. The key is never printed.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { generateElectionKeyPair } from './src/lib/voting/blind-ballot-token';

async function main() {
  const id = process.argv[2] ?? '';
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) throw new Error('Give the election ID only, with no < > or quotes.');
  if (!existsSync('.env.local')) throw new Error('.env.local not found. Run this in the project folder.');
  const { privatePkcs8B64 } = await generateElectionKeyPair();
  // Drop old BALLOT_SIGNING_KEYS entries, including a value that wrapped onto extra lines.
  const text = readFileSync('.env.local', 'utf8').replace(/\r/g, '')
    .replace(/^[ \t]*BALLOT_SIGNING_KEYS=(?:'[^']*'|.*)\n?/gm, '')
    .replace(/\n*$/, '\n');
  writeFileSync('.env.local', `${text}BALLOT_SIGNING_KEYS='${JSON.stringify({ [id]: privatePkcs8B64 })}'\n`);
  console.log('Saved the key for election', id, '(length', privatePkcs8B64.length + ')');
}

main().catch((e) => { console.error(e.message); process.exit(1); });
