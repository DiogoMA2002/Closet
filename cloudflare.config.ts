import type { CloudflareConfig } from "cf/config";

export default {
  worker: {
    "name": "closet",
    "compatibilityDate": "2026-11-28",
    "observability": {
      "enabled": true,
      "traces": { "enabled": true }
    },
    "assets": {
      "notFoundHandling": "single-page-application"
    }
  }
} satisfies CloudflareConfig;
