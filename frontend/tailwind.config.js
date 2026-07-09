export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        mint: { 50:'#f0fdf4',100:'#dcfce7',200:'#bbf7d0',300:'#86efac',400:'#4ade80',500:'#22c55e',600:'#16a34a',700:'#15803d' },
        sage: { 50:'#f6fef9',100:'#edfbf3',200:'#d1f5e3',300:'#a7ebb0',400:'#6dcc85',500:'#3aaf5c',600:'#2d8f4a' },
        forest: { 600:'#166534',700:'#14532d',800:'#052e16' }
      },
      fontFamily: {
        display: ['DM Serif Display', 'serif'],
        body: ['Plus Jakarta Sans', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace']
      },
      animation: {
        'float': 'float 6s ease-in-out infinite',
        'pulse-soft': 'pulse-soft 3s ease-in-out infinite',
        'slide-up': 'slide-up 0.6s ease-out',
        'fade-in': 'fade-in 0.8s ease-out',
        'glow': 'glow 2s ease-in-out infinite alternate',
        'spin-slow': 'spin 8s linear infinite',
        'aurora': 'aurora 10s ease-in-out infinite',
        'aurora-delayed': 'aurora 12s ease-in-out infinite 2s',
      },
      keyframes: {
        float: { '0%,100%':{ transform:'translateY(0px)' }, '50%':{ transform:'translateY(-20px)' } },
        'pulse-soft': { '0%,100%':{ opacity:1 }, '50%':{ opacity:0.7 } },
        'slide-up': { '0%':{ opacity:0, transform:'translateY(30px)' }, '100%':{ opacity:1, transform:'translateY(0)' } },
        'fade-in': { '0%':{ opacity:0 }, '100%':{ opacity:1 } },
        'glow': { '0%':{ boxShadow:'0 0 20px rgba(34,197,94,0.3)' }, '100%':{ boxShadow:'0 0 40px rgba(34,197,94,0.7)' } },
        aurora: {
          '0%, 100%': { transform: 'translate(0, 0) scale(1)' },
          '33%': { transform: 'translate(30px, -20px) scale(1.05)' },
          '66%': { transform: 'translate(-20px, 15px) scale(0.98)' },
        },
      },
      backdropBlur: { xs: '2px' },
      boxShadow: {
        'glow-sm': '0 0 15px rgba(34,197,94,0.3)',
        'glow-md': '0 0 30px rgba(34,197,94,0.4)',
        'glow-lg': '0 0 60px rgba(34,197,94,0.5)',
        'card': '0 4px 24px rgba(0,0,0,0.06), 0 1px 6px rgba(0,0,0,0.04)',
        'card-hover': '0 12px 48px rgba(0,0,0,0.1), 0 4px 16px rgba(34,197,94,0.15)',
      }
    },
  },
  plugins: [],
}
