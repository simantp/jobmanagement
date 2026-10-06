# Operational Instructions and Coding Rules (AGENTS.md)

<laravel-boost-guidelines>
=== foundation rules ===

# Laravel Boost Guidelines

## Foundational Context

This application is a Laravel 13 application running on PHP 8.5 with an Inertia.js + React 18 frontend and shadcn/ui design system customized with the **HS Creations** brand palette.

Before relying on a package's API, confirm its installed version:
- PHP packages: run `composer show --direct` to list direct dependencies with versions, or `composer show <vendor/package>` for a single package.
- JS packages: check `package.json` for the installed versions.

## Conventions

- You must follow all existing code conventions used in this application. When creating or editing a file, check sibling files for the correct structure, approach, and naming.
- Use descriptive names for variables and methods. For example, `isRegisteredForDiscounts`, not `discount()`.
- Check for existing components in `resources/js/Components/ui/` before writing a new one.

=== boost rules ===

# Laravel Boost

## Tools
- Run Artisan commands directly via the command line (e.g., `php artisan route:list`).
- Read configuration values using dot notation: `php artisan config:show app.name`.

=== php rules ===

# PHP
- Always use curly braces for control structures, even for single-line bodies.
- Use PHP 8 constructor property promotion.
- Use explicit return type declarations and type hints for all method parameters.

=== laravel/core rules ===

# Do Things the Laravel Way
- Use `php artisan make:` commands to create new files.
- Pass `--no-interaction` to Artisan commands.
- For APIs, default to using Eloquent API Resources and API versioning unless existing API routes do not.
- When generating links to other pages, prefer named routes and the `route()` function.

=== pint/core rules ===

# Laravel Pint Code Formatter
- If you have modified any PHP files, run `vendor/bin/pint app database routes tests` before finalizing changes.

</laravel-boost-guidelines>

## Project Brand Identity & Design System
- **Brand Name**: HS Creations
- **Logo Asset**: `public/images/logo.png`
- **Color Palette**:
  - Primary Brand Crimson Red: `#B91C1C` / `#C53030`
  - Primary Brand Vivid Orange: `#EA580C` / `#F97316` / `#F58220`
  - Accent Mosaic Colors: Amber (`#EAB308`), Sky Blue (`#0284C7`), Lime (`#84CC16`)
  - Primary Gradient: `from-[#B91C1C] via-[#EA580C] to-[#F97316]`
- **Design Tokens**: Defined in `resources/css/app.css` and `tailwind.config.js` with dark & light mode support.

## Testing & Quality Assurance Rules
- Run `php artisan test` after every feature or model alteration.
- Ensure all tests pass with 0 failures before delivering work.
- Maintain test coverage across role authorization (`admin` vs `staff`), CRUD operations, status updates, and note logging.

## Continuous Documentation Maintenance
Whenever code or schema changes are made, update the corresponding documentation files:
- `ARCHITECTURE.md`
- `DATABASE.md`
- `API.md`
- `FEATURES.md`
- `CHANGELOG.md`
- `DEPLOYMENT.md`
