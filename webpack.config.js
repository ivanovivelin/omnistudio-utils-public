const path = require('path');
const TerserPlugin = require('terser-webpack-plugin');

module.exports = {
  entry: {
    index: './index.js',  // The main module entry point
    cli: './bin/cli.js',      // The CLI script entry point
  },
  output: {
    filename: '[name].js',  // Output 'index.js' and 'cli.js' in the dist directory
    path: path.resolve(__dirname, 'dist'),
  },
  mode: 'production',
  target: 'node',  // Ensure we're bundling for Node.js
  optimization: {
    minimize: true,
    minimizer: [new TerserPlugin()],
  },
  externals: {
    fs: 'commonjs fs',
    path: 'commonjs path',
  }
};
