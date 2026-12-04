module.exports = {
  darkMode: 'media',
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: Object.fromEntries(
        ['background', 'foreground', 'card', 'border', 'input', 'muted', 'muted-foreground', 'primary', 'primary-foreground', 'ring', 'destructive']
          .map((color) => [color, 'hsl(var(--' + color + '))'])
      ),
    },
  },
};
