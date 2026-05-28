@import url("https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600;9..144,700&family=Inter+Tight:wght@400;500;600;700&display=swap");

@tailwind base;
@tailwind components;
@tailwind utilities;

:root {
  --safe-top: env(safe-area-inset-top);
  --safe-bottom: env(safe-area-inset-bottom);
}

html, body {
  background-color: theme("colors.paper.50");
  color: theme("colors.ink.900");
  font-family: theme("fontFamily.sans");
  -webkit-tap-highlight-color: transparent;
  -webkit-font-smoothing: antialiased;
}

body {
  padding-top: var(--safe-top);
  padding-bottom: var(--safe-bottom);
}

/* Botón base */
@layer components {
  .btn {
    @apply inline-flex items-center justify-center gap-2 rounded-full px-5 py-3
           font-medium transition active:scale-[0.98] disabled:opacity-40
           disabled:pointer-events-none select-none;
  }
  .btn-primary  { @apply btn bg-ink-900 text-paper-50 hover:bg-ink-800; }
  .btn-secondary{ @apply btn bg-paper-100 text-ink-900 hover:bg-paper-200; }
  .btn-ghost    { @apply btn bg-transparent text-ink-900 hover:bg-paper-100; }
  .btn-danger   { @apply btn bg-danger text-paper-50 hover:opacity-90; }

  .card {
    @apply rounded-2xl bg-white border border-paper-200 shadow-card;
  }

  .input {
    @apply w-full rounded-xl bg-paper-100 border border-transparent
           px-4 py-3 outline-none placeholder:text-ink-500
           focus:bg-white focus:border-ink-300 transition;
  }

  .chip {
    @apply inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium;
  }
}

/* Scrollbar bonita pero discreta */
::-webkit-scrollbar { width: 8px; height: 8px; }
::-webkit-scrollbar-thumb { background: theme("colors.paper.300"); border-radius: 999px; }

/* Animación sutil para entrada de tarjetas */
@keyframes rise {
  from { opacity: 0; transform: translateY(6px); }
  to   { opacity: 1; transform: translateY(0); }
}
.rise { animation: rise 0.28s ease-out both; }
