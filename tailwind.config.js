module.exports = {
  darkMode: 'media',
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: Object.fromEntries(
        ['background', 'foreground', 'muted-foreground', 'panel', 'line', 'accent', 'accent-ink', 'danger']
          .map((color) => [color, 'hsl(var(--' + color + '))'])
      ),
    },
  },
};
