# File change manifest: School Voting Phase 9

Every file in this package, its status relative to the Phases 1 to 8 project, and its SHA-256.
Verify a file with: `sha256sum <file>`

| File | Status | SHA-256 |
|---|---|---|
| `.env.example` | MODIFIED (install manually / appended by installer) | `98190d8ee170ca7a631621b3bd6426ae8671f635edbcf5d93a3c346167db4ae5` |
| `README.md` | DOCUMENT / INSTALLER | `c0157872a3529a3a87a80abcf5116c106f21a28260332a5b89d87d021b202053` |
| `docs/PHASE9_INSTALL.md` | DOCUMENT / INSTALLER | `882237e05ce8086b76ce5adc5faf7fd8b5e14b3be0fdac0928ef64094079f4e4` |
| `docs/PHASE9_PRIVACY_DESIGN.md` | DOCUMENT / INSTALLER | `ccf5dcc5b9f8c08d8090348edb75334a7a826279a1904f4791c04fdd911a1bbe` |
| `docs/PHASE9_TEST_RESULTS.md` | DOCUMENT / INSTALLER | `35b887af422167bc0ee1f051209ba8bb50c75992dbf51d79512009ba6cbc9281` |
| `install-phase9.sh` | DOCUMENT / INSTALLER | `4eb64d3ef9e9ec14b4ba9e943dd40ffc16309afbb54e066f68201ec9249c695d` |
| `package-lock.json` | MODIFIED (install manually / appended by installer) | `325915ed337367008ad5173cc41e08c7e4f67dc2e5118888cb6d847ada49dc9a` |
| `package.json` | MODIFIED (install manually / appended by installer) | `bf6f21d7488f1a7de41867cebc6306f217b06521dcf37b0550766d423871198c` |
| `scripts/generate-election-ballot-key.ts` | NEW | `4bef8979d6c07adf581aa0ca6bfe62f7fb52c3f716af935922cd79da0b0057de` |
| `src/app/api/vote/ballot/route.ts` | NEW | `6ad50ba4b4bf266220fd8def964a223dc5d8a63ac121c2d7f79cf2e3f998eb3d` |
| `src/app/api/vote/submit/route.ts` | MODIFIED (existing file, replaced by approved Phase 9 version) | `6423c06db284fbd2defb2b654641cdeb9a17de3749c4e0cbcc9eb654043b0e84` |
| `src/app/api/vote/token/route.ts` | NEW | `f0131fd54ba0818312aaca5ef67023239174e9ae4545e021d1a668c80bc83e7e` |
| `src/app/vote/confirmation/page.tsx` | NEW | `343d2d11efabda55d13c4ce28cb3544c85c7210822ca36a5ecdeada4a008e34a` |
| `src/app/vote/review/page.tsx` | MODIFIED (existing file, replaced by approved Phase 9 version) | `6d80138a66370597e2fe39fb6c571932dc9850d158b0505bf40a68aa8c9bafd9` |
| `src/components/public/vote-now-page.css` | MODIFIED (existing file, replaced by approved Phase 9 version) | `8a31d68e9b99daac58fd0ed31c4a094c930fb5434d4190769c898968184ebca5` |
| `src/components/public/vote-now-page.tsx` | MODIFIED (existing file, replaced by approved Phase 9 version) | `1418ce3994b8ef77d81c10426893a014986132f276ec29aa46557eed21b41036` |
| `src/components/voting/ballot-review.tsx` | NEW | `aadfa51742d640860e882104501a8edfe3642e57d20e80673508772dc29c1968` |
| `src/components/voting/vote-confirmation.tsx` | NEW | `9da1a68848370d315594ee41276c3ee3d48f7a54e9613d03478e14cd53dd3388` |
| `src/components/voting/voting-flow.css` | NEW | `cb5352071f3c35484e34648deac0d712263928fab6ec3d53ca7109742c5d08ef` |
| `src/lib/voting/ballot-client.ts` | NEW | `f9e131129756bbfa6c42883d47e9eda33b42eb91a1d03fe838ceb070763b68a4` |
| `src/lib/voting/ballot-draft.ts` | NEW | `8d06f90f22906f9ffed933ba21480e02195db90da1ef4e5209cd69cca47ec5a0` |
| `src/lib/voting/ballot-keys.ts` | NEW | `cf75762f0a1cdd2cc3b6c1e204e2bee2fb08eefb0801868f416569a90f80114f` |
| `src/lib/voting/ballot-options.ts` | NEW | `54c7bd1f3faeca0311088a6fc2a0b26d3c9bb5a3a61601516e5fd85ac0f86291` |
| `src/lib/voting/ballot-rules.ts` | NEW | `9b5dd66ca188c47f33fb3bdd62251776bb7ef58331ed9a3019bd06d4b6f0309e` |
| `src/lib/voting/blind-ballot-token.ts` | NEW | `fece2a7422a2dcbeb297ebbb87d90ecda3d7ef9270ab06d72050b93e43a9d5e8` |
| `src/lib/voting/request-origin.ts` | NEW | `3d53c970424c4c3c8fc226d49bd76dbc4bbe0a0133ed0ed321bb57a077a1b0aa` |
| `supabase/migrations/202612170010_phase9_anonymous_ballots.sql` | NEW | `ea90baad6ef238048ff13175834971c03264959065050a905de4f9a68d8acf42` |
| `supabase/tests/phase9_concurrency_test.sh` | NEW | `8b194449ae279fa752ea6629dd01c30430c61977906061ddc2591c12e4a2b418` |
| `supabase/tests/phase9_local_sql_tests.sql` | NEW | `44db48b28598d535e1ca16e5f88c0c5bd5ff012df01f2eb220608f59055a2870` |
| `tests/e2e/voting-browser.test.ts` | NEW | `0680a7bc37372a2cb95c5d81dec26d63d363af82ad3dedc6fc1eca962421372a` |
| `tests/e2e/voting-live.test.ts` | NEW | `5b7b18f41d24b5ea7723464e363752a1e2a7782dd111f1f21cfe8747fe133a7a` |
| `tests/local-stack/README.md` | DOCUMENT / INSTALLER | `1abe9b23a932ec4f1f8ba956efdae8af5de7be3a79267001fb9d2935790507cd` |
| `tests/local-stack/pgrst.conf.example` | NEW | `61259b7dca9cf1b40106017866c6c787c09d59c73dfab26abf83c9053b34059c` |
| `tests/local-stack/proxy.mjs` | NEW | `d76f6df27657737a2b941b12c7042b5b1a8f554c87f1b8d0e82a507cd8953923` |
| `tests/local-stack/stub-auth.sql` | NEW | `026a5510ebe8171216024848bc9fbf15517ce546f1d630b01e2e10bf0087d2fd` |
| `tests/voting/ballot-client.test.ts` | NEW | `446069217beeeb9a6402a717cc394a6449c599e25da7bad50d7bd4ee84e580ca` |
| `tests/voting/ballot-draft.test.ts` | NEW | `46fa43af26a7b4b5ecfa3496229128e98b6f73d36f4f0d3681da59d344491c95` |
| `tests/voting/ballot-rules.test.ts` | NEW | `a818b3ad3e07b7d79ce81228196c3840095fe1f4286c1d32010d5ebcac6c2c24` |
| `tests/voting/blind-ballot-token.test.ts` | NEW | `e331efdc1dd011e13db16bbe8c43325e6b43d80308b2f614850e3d6d6cc7f270` |
| `tests/voting/request-origin.test.ts` | NEW | `03d7d0fb285b459c23221d48bb25066668dd781106a7e41c9873a9fe31a296d2` |

Counts:
- NEW files: 27
- MODIFIED files: 7
- Documents and installer: 6
- Total: 40
