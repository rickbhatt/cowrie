module.exports = function (api) {
  api.cache(true);
  return {
    presets: ["babel-preset-expo"],
    // drizzle-kit migrations are .sql files; inline them as strings so
    // src/db/migrations/migrations.js can import them.
    plugins: [["inline-import", { extensions: [".sql"] }]],
  };
};
