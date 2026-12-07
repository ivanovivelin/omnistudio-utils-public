const path = require('path');
const TerserPlugin = require('terser-webpack-plugin');
const webpack = require('webpack'); // Add this to use BannerPlugin

module.exports = {
  entry: {
    index: './index.js',  // Your main entry point
    cli: './bin/cli.js',      // Your CLI entry point
  },
  output: {
    filename: '[name].js',     // Outputs both dist/index.js and dist/cli.js
    path: path.resolve(__dirname, 'dist'),
    library: { type: 'commonjs2' }, // keep index.js's module.exports in the bundle
  },
  mode: 'production',
  target: 'node',  // Ensure it's for Node.js
  optimization: {
    minimize: true,
    minimizer: [
      new TerserPlugin({
        terserOptions: {
          output: {
            comments: false,  // Strip all comments except the shebang
          },
        },
        extractComments: false,  // Do not extract comments into separate files
      }),
    ],
  },
  plugins: [
    new webpack.BannerPlugin({
      banner: '#!/usr/bin/env node',
      raw: true,  // Ensure this is added as a raw string, not a comment
      entryOnly: true,  // Only add this to the entry point (cli.js)
    }),
  ],
  externals: {
    fs: 'commonjs fs',
    path: 'commonjs path',
  },
  module: {
    rules: [
      {
        test: /\.js$/,
        exclude: /node_modules/,
        use: {
          loader: 'babel-loader',
          options: {
            presets: ['@babel/preset-env'],
          },
        },
      },
    ],
  },
};
