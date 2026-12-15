## Style

Favor concise code. Use the DRY principle (e.g. search for existing types before creating new ones, even if it means refactoring them into multiple types).
Call Yagni on yourself readily. New layers and modules should be added only when necessary.

When naming variables,

Work with the framework (Django or any frontend). This means using default behavior over custom code when possible. Never add code that only restates default behavior.

All variables and types in JS/TS/TSX/Vue files should be camelCase. Never use snake_case. You can use SCREAMING_SNAKE_CASE for constants.

JS, Typescript, TSX, Vue and CSS and SCSS code is indented with tabs.


## Testing Guidelines
- Do not add tests that only excercise the framework or library code and local configuration.
- Tests should not assert exact error or success messages. As much as possible, wording or formatting changes should not break tests.
- Prefer straight-line tests that keep the relevant setup, action, and expected outcome together. Repeat simple setup or assertions when that makes a test easier to understand on its own.
- Use helpers when their names and arguments make the test easier to read. Keep the data and decisions that determine the outcome visible in the test itself. Use loops or parameterized cases when a short table makes the cases easier to scan. Give distinct behaviors their own named tests.

## Commit & Pull Request Guidelines

Commit messages should not state information that is obvious from looking at diffs. Commit messages should focus on features and business reasons for code changes.

## Coding guidelines

Use trailing commas on multi-line argument lists and data structures.

Use defaults when the contract gives an absent value a defined meaning. When required data is missing or invalid, fail the affected operation with enough context to diagnose it. If an intentional recovery lets the operation continue, make the data problem visible.

When naming variables or functions be careful of common expressions that could be misread. Only abbreviate if the abbreviation is commonly used and unambiguous.
