const path = require("path");

module.exports = {
  mode: "production",
  entry: "./src/egov-telemetry.js",
  output: {
    filename: "egov-telemetry.js",
    path: path.resolve(__dirname, "dist")
  },
  performance: { hints: false },
  module: {
    rules: [
      {
        test: /\.m?js$/,
        exclude: /(node_modules|bower_components|vendor)/,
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
