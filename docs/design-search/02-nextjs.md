## UI Pro Max Stack Guidelines
**Stack:** nextjs | **Query:** app shell navigation state hydration
**Source:** stacks/nextjs.csv | **Found:** 6 results

### Result 1
- **Category:** Routing
- **Guideline:** Handle loading states
- **Description:** Use loading.tsx for route loading UI
- **Do:** loading.tsx alongside page.tsx
- **Don't:** Manual loading state management
- **Code Good:** app/dashboard/loading.tsx
- **Code Bad:** useState for loading in page
- **Severity:** Medium
- **Docs URL:** https://nextjs.org/docs/app/building-your-application/routing/loading-ui-and-streaming
- **Applies To:** nextjs 16.2
- **Status:** active
- **Verified At:** 2026-08-13

### Result 2
- **Category:** Link
- **Guideline:** Use next/link for navigation
- **Description:** Client-side navigation with prefetching
- **Do:** <Link href=""> for internal links
- **Don't:** <a> for internal navigation
- **Code Good:** <Link href="/about">About</Link>
- **Code Bad:** <a href="/about">About</a>
- **Severity:** High
- **Docs URL:** https://nextjs.org/docs/app/api-reference/components/link
- **Applies To:** nextjs 16.2
- **Status:** active
- **Verified At:** 2026-08-13

### Result 3
- **Category:** Performance
- **Guideline:** Use Partial Prerendering
- **Description:** Combine static and dynamic in one route
- **Do:** Static shell with Suspense holes
- **Don't:** Full dynamic or static pages
- **Code Good:** Static header + dynamic content
- **Code Bad:** Entire page SSR
- **Severity:** Low
- **Docs URL:** https://nextjs.org/docs/app/building-your-application/rendering/partial-prerendering
- **Applies To:** nextjs 16.2
- **Status:** active
- **Verified At:** 2026-08-13

### Result 4
- **Category:** Routing
- **Guideline:** Use App Router for new projects
- **Description:** App Router is the recommended approach in Next.js 14+
- **Do:** app/ directory with page.tsx
- **Don't:** pages/ for new projects
- **Code Good:** app/dashboard/page.tsx
- **Code Bad:** pages/dashboard.tsx
- **Severity:** Medium
- **Docs URL:** https://nextjs.org/docs/app
- **Applies To:** nextjs 16.2
- **Status:** active
- **Verified At:** 2026-08-13

### Result 5
- **Category:** Link
- **Guideline:** Use scroll option appropriately
- **Description:** Control scroll behavior on navigation
- **Do:** scroll={false} for tabs pagination
- **Don't:** Always scroll to top
- **Code Good:** <Link scroll={false}>
- **Code Bad:** Manual scroll management
- **Severity:** Low
- **Docs URL:** 
- **Applies To:** nextjs 16.2
- **Status:** active
- **Verified At:** 2026-08-13

### Result 6
- **Category:** Routing
- **Guideline:** Use file-based routing
- **Description:** Create routes by adding files in app directory
- **Do:** page.tsx for routes layout.tsx for layouts
- **Don't:** Manual route configuration
- **Code Good:** app/blog/[slug]/page.tsx
- **Code Bad:** Custom router setup
- **Severity:** Medium
- **Docs URL:** https://nextjs.org/docs/app/building-your-application/routing
- **Applies To:** nextjs 16.2
- **Status:** active
- **Verified At:** 2026-08-13

