<laravel-boost-guidelines>
=== foundation rules ===

# Laravel Boost Guidelines

## Foundational Context

This application is a Laravel application running on PHP 8.5. Always use the APIs that match the installed major version of each package — do not assume a version.

Before relying on a package's API, confirm its installed version:
- PHP packages: run `composer show --direct` to list direct dependencies with versions, or `composer show <vendor/package>` for a single package.
- JS packages: check `package.json` for the installed versions.

## Conventions

- You must follow all existing code conventions used in this application. When creating or editing a file, check sibling files for the correct structure, approach, and naming.
- Use descriptive names for variables and methods. For example, `isRegisteredForDiscounts`, not `discount()`.
- Check for existing components to reuse before writing a new one.

## Verification Scripts

- Do not create verification scripts or tinker when tests cover that functionality and prove they work. Unit and feature tests are more important.

## Application Structure & Architecture

- Stick to existing directory structure; don't create new base folders without approval.
- Do not change the application's dependencies without approval.

## Frontend Bundling

- If a frontend change doesn't show in the UI or you get a "Unable to locate file in Vite manifest" error, run `npm run build` or ask the user to run `npm run dev` or `composer run dev`.

## Documentation Files

- You must only create documentation files if explicitly requested by the user.

=== boost rules ===

# Laravel Boost

## Project Rules

- This project contains committed, area-grouped rules in `.ai/rules` when that directory exists, including path-scoped framework guidelines under `.ai/rules/boost`. Before you enter plan mode or create/edit any file, you MUST first: open @.ai/rules/index.md (it maps file globs to rule files), read every rule file whose globs cover the path(s) in scope, and run `grep -rin 'keyword' .ai/rules` to catch what a path match alone misses. Do not write code until you have read and are following every matching rule. If `.ai/rules` does not exist, continue without it.

## Artisan

- Run Artisan commands directly via the command line (e.g., `php artisan route:list`). Use `php artisan list` to discover available commands and `php artisan [command] --help` to check parameters.
- Inspect routes with `php artisan route:list`. Filter with: `--method=GET`, `--name=users`, `--path=api`, `--except-vendor`, `--only-vendor`.
- Read configuration values using dot notation: `php artisan config:show app.name`, `php artisan config:show database.default`. Or read config files directly from the `config/` directory.

## Tinker

- Execute PHP in app context for debugging and testing code. Do not create models without user approval, prefer tests with factories instead. Prefer existing Artisan commands over custom tinker code.
- Always use single quotes to prevent shell expansion: `php artisan tinker --execute 'Your::code();'`
  - Double quotes for PHP strings inside: `php artisan tinker --execute 'User::where("active", true)->count();'`

=== php rules ===

# PHP

- Always use curly braces for control structures, even for single-line bodies.
- Use PHP 8 constructor property promotion: `public function __construct(public GitHub $github) { }`. Do not leave empty zero-parameter `__construct()` methods unless the constructor is private.
- Use explicit return type declarations and type hints for all method parameters: `function isAccessible(User $user, ?string $path = null): bool`
- Use TitleCase for Enum keys: `FavoritePerson`, `BestLake`, `Monthly`.
- Prefer PHPDoc blocks over inline comments. Only add inline comments for exceptionally complex logic.
- Use array shape type definitions in PHPDoc blocks.

=== deployments rules ===

# Deployment

- Laravel can be deployed using [Laravel Cloud](https://cloud.laravel.com/), which is the fastest way to deploy and scale production Laravel applications.

=== laravel/core rules ===

# Do Things the Laravel Way

- Use `php artisan make:` commands to create new files (i.e. migrations, controllers, models, etc.). You can list available Artisan commands using `php artisan list` and check their parameters with `php artisan [command] --help`.
- If you're creating a generic PHP class, use `php artisan make:class`.
- Pass `--no-interaction` to all Artisan commands to ensure they work without user input. You should also pass the correct `--options` to ensure correct behavior.

### Model Creation

- When creating new models, create useful factories and seeders for them too. Ask the user if they need any other things, using `php artisan make:model --help` to check the available options.

## APIs & Eloquent Resources

- For APIs, default to using Eloquent API Resources and API versioning unless existing API routes do not, then you should follow existing application convention.

## URL Generation

- When generating links to other pages, prefer named routes and the `route()` function.

## Testing

- When creating models for tests, use the factories for the models. Check if the factory has custom states that can be used before manually setting up the model.
- Faker: Use methods such as `$this->faker->word()` or `fake()->randomDigit()`. Follow existing conventions whether to use `$this->faker` or `fake()`.
- When creating tests, make use of `php artisan make:test [options] {name}` to create a feature test, and pass `--unit` to create a unit test. Most tests should be feature tests.

=== pint/core rules ===

# Laravel Pint Code Formatter

- If you have modified any PHP files, you must run `vendor/bin/pint --dirty --format agent` before finalizing changes to ensure your code matches the project's expected style.
- Do not run `vendor/bin/pint --test --format agent`, simply run `vendor/bin/pint --format agent` to fix any formatting issues.

=== phpunit/core rules ===

# PHPUnit

- This project uses PHPUnit. Create tests with `php artisan make:test --phpunit {name}`.
- Do not include the test suite directory in `{name}`. Use `SomeFeatureTest`, not `Feature/SomeFeatureTest`.
- Read the `testing-best-practices` skill for guidance on coverage, naming, structure, dependency isolation, and review.

## Running Tests

- Run the narrowest set of tests that covers the change. Pass a file path or `--filter=testName` to `php artisan test --compact`.
- Rerun a test after each change to it.
- Run `vendor/bin/phpunit` to call the test runner directly. It accepts the same file path and `--filter=testName` arguments.

</laravel-boost-guidelines>
## PHP / Laravel: Larastan level 9

All PHP code must pass Larastan at level 9 (`phpstan.neon`). Level 9 is strict about
`mixed`: you may not call methods on it, access properties on it, use it in
arithmetic/string operations, or pass it where a specific type is expected.
Narrow every `mixed` value to a real type before using it.

### Typing rules
- Every method/function has native parameter and return types. Use `void`, `never`,
  `?T`, and union types as appropriate. No untyped parameters or returns.
- Every class property has a native type.
- Arrays and collections always have generic types in PHPDoc:
  `@param array<string, int> $map`, `@return list<User>`,
  `@return Collection<int, Order>`, `@var array{id: int, name: string}`.
  Never leave `array` or `Collection` unparameterized.
- Eloquent relationships declare generic return types:
  `@return HasMany<Post, $this>`, `@return BelongsTo<User, $this>`.
- Models document non-obvious attributes with `@property` / `@property-read`,
  and use `$casts` / `casts()` so attribute types are known.
- Query scopes, accessors, and custom builders have explicit generic types.

### Handling Laravel's `mixed` sources
- Request input: use typed accessors (`$request->string('name')`,
  `->integer()`, `->boolean()`, `->float()`, `->enum()`, `->date()`) or
  validated data from a Form Request, not `$request->input()` / `$request->get()`.
- Config: use `Config::string()`, `Config::integer()`, `Config::boolean()`,
  `Config::array()` instead of `config()`. Never call `env()` outside `config/`.
- `json_decode`, cache reads, session reads, external API responses, and
  `$model->getAttribute()`: narrow with explicit checks (`is_string`, `is_int`,
  `is_array`, `instanceof`) or a validated DTO before use. Throw or return early on
  unexpected types.
- Prefer small typed DTOs / value objects over passing raw associative arrays
  between layers.

### Forbidden
- Adding entries to `phpstan-baseline.neon`.
- Lowering `level`, adding `excludePaths`, or adding `ignoreErrors` patterns in
  `phpstan.neon`.
- `@phpstan-ignore` / `@phpstan-ignore-next-line` / `@phpstan-ignore-line`.
  The only exception is a genuine false positive, and then use the
  identifier-specific form with a reason:
  `// @phpstan-ignore argument.type (Larastan doesn't model X; see <link>)`
  and call it out in your summary.
- `@var` annotations that assert a type the code does not actually guarantee
  (e.g. `/** @var User $user */` on a value that could be null). Narrow with a
  real check instead.
- Using `mixed` as a declared type to make errors go away. `mixed` is allowed
  only where the value is truly arbitrary and is immediately narrowed.
- Silencing with `@` or broad `(string)` / `(int)` casts on `mixed` to satisfy the
  analyzer.

### Existing code
- Don't fix unrelated Larastan errors outside the scope of the task. If the
  baseline contains errors in code you touch, fix those errors and remove the
  corresponding baseline entries (regenerate the baseline only if it shrinks).

### Verification
After changing any PHP file, run
`vendor/bin/phpstan analyse --memory-limit=2G`
(or the project's composer script) and resolve all errors before reporting the task
done. Do not report a task complete while PHPStan is failing.