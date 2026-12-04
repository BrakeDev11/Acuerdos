export default {
  printWidth: 100,
  trailingComma: 'es5',
  singleQuote: true,
  singleAttributePerLine: true,
  endOfLine: 'lf',
  overrides: [
    {
      files: '*.html',
      options: {
        parser: 'angular',
      },
    },
  ],
  plugins: ['prettier-plugin-packagejson', 'prettier-plugin-tailwindcss'],
  tailwindStylesheet: './src/styles/styles.css',
};
