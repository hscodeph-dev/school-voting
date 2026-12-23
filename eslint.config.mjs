import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
export default defineConfig([...nextVitals, ...nextTs, globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]), {
  // These files show uploaded or configurable images with plain <img>, so next/image is not required here.
  files: [
    "src/app/admin/elections/\\[id\\]/election-detail.tsx",
    "src/app/admin/website/website-manager.tsx",
    "src/components/public/mobile/mobile-nav.tsx",
    "src/components/public/public-site.tsx",
    "src/components/voting/ballot-review.tsx",
  ],
  rules: { "@next/next/no-img-element": "off" },
}]);
