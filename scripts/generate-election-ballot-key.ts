// Phase 9: create one election's blind-signing key pair.
// Usage: npm run ballot:key -- <election-uuid> <output-file>
// The PRIVATE key is written to <output-file> with owner-only permissions (0600), never printed.
// Add it to the server secret BALLOT_SIGNING_KEYS and then delete the file. Never commit it.
import { writeFileSync, existsSync } from 'node:fs';
import { generateElectionKeyPair } from '../src/lib/voting/blind-ballot-token';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function main() {
  const [electionId, outFile] = process.argv.slice(2);
  if (!electionId || !UUID.test(electionId) || !outFile) {
    console.error('Usage: npm run ballot:key -- <election-uuid> <output-file>');
    process.exit(1);
  }
  if (existsSync(outFile)) {
    console.error('Refusing to overwrite an existing file. Choose a new output path.');
    process.exit(1);
  }
  const keys = await generateElectionKeyPair();
  const secret = JSON.stringify({ [electionId]: keys.privatePkcs8B64 }, null, 2);
  writeFileSync(outFile, secret + '\n', { mode: 0o600, flag: 'wx' });
  console.log('Private key written (owner-only) to:', outFile);
  console.log('Public key (safe to share; the server publishes it to voters):');
  console.log(keys.publicSpkiB64);
  console.log('Next: add the contents of that file to BALLOT_SIGNING_KEYS in the server environment, then delete the file.');
}

main().catch(() => { console.error('Key generation failed.'); process.exit(1); });
