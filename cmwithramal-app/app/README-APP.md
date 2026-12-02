Everything inside app/ maps directly to URLs, page wrappers, and Next.js special conventions:

1. Pages & Route Folders: Every URL path has a folder with a page.tsx file (e.g., app/page.tsx for /, app/courses/page.tsx for /courses, app/login/page.tsx for /login).

2. Layouts: app/layout.tsx (the root <html> and <body> shell with your global Header and Footer) plus nested layouts like app/dashboard/layout.tsx for sections with a sidebar.

3. Special Next.js UI Files: loading.tsx (loading skeletons), error.tsx (error boundaries), and not-found.tsx (custom 404 page).

4. API Routes & Server Actions: Backend endpoints like app/api/contact/route.ts or webhook handlers.

5. Global Styles & Metadata: globals.css, favicon.ico, and SEO files like robots.ts or sitemap.ts.