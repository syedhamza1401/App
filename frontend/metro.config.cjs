// metro.config.js
const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");
const { FileStore } = require("metro-cache");

// Get default config
const config = getDefaultConfig(__dirname);

// Force POSIX-style path and file:// URL
let cacheRoot = process.env.METRO_CACHE_ROOT || path.join(__dirname, ".metro-cache");
cacheRoot = cacheRoot.replace(/\\/g, "/");

// Use file:// URL to avoid ESM scheme issues
config.cacheStores = [
  new FileStore({ root: "file://" + cacheRoot + "/cache" }),
];

// Reduce workers to avoid issues
config.maxWorkers = 2;

// Export as CommonJS
module.exports = config;