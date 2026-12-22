const { loadEnvConfig } = require("@next/env");

loadEnvConfig(__dirname);
require("./.next/standalone/apps/web/server.js");
