const path = require("path");

module.exports = {
  mode: "production",
  entry: "./src/egov-telemetry.js",
  output: {
    filename: "egov-telemetry.js",
    path: path.resolve(__dirname, "dist")
  },
  performance: { hints: false },
  resolve: {
    alias: { ajv$: path.resolve(__dirname, "src/no-validation.js") }
  },
  module: {
    rules: [
      {
        test: /\.m?js$/,
        exclude: /node_modules/,
        use: {
          loader: "babel-loader",
          options: {
            presets: ["@babel/preset-env"]
          }
        }
      }
    ]
  }
};
