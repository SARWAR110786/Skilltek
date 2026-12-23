# Skilltek LMS

The student, teacher and admin portal, and the institute's own website. Separate from the Skilltek company site.

- Planned address: https://lms.theskilltek.com
- Database: PostgreSQL (Prisma), the same structure as the current live system. No table was changed by the new design
- Look and institute details: `src/lib/institute.ts` (name, colour, contact)

## Settings

`DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET` as in the live system, plus:

- `NEXT_PUBLIC_SITE_URL`: the address of this site
- `NEXT_PUBLIC_MAIN_SITE_URL`: the company site. The footer links to it once set

## Not built yet

Several institutes in one system. Today every table belongs to one institute; each needs an institute column and every query a filter before a second institute is added.
