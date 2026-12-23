# Contributing to My Village

Bug reports, Spanish and English copy improvements, accessibility fixes and original village designs are welcome.

## Reporting a problem

Include the browser, device, viewport, steps to reproduce, expected result and actual result. Use a sample village. Remove personal goals, invitations, email addresses and phone numbers from screenshots. Report security issues privately through GitHub's **Security → Report a vulnerability** option when available.

## Making a change

1. Fork the repository, clone your fork and create a branch.
2. Follow [SETUP.md](SETUP.md) and use a development database for any online features.
3. Keep the change focused. Add a regression test for fixes and update English and Spanish text together.
4. Run `npm test` and `npm run build`. For UI changes, check touch and desktop layouts and include screenshots. For Friends changes, run `npm run test:friends` against local Vite with PostgreSQL tools installed.
5. Open a pull request describing what changed, how you tested it and any migration steps.

Keep credentials, personal data, database dumps and local environment files out of commits. Use original assets or include the source and license for anything you have permission to redistribute. Contributions to the code are submitted under this project's MIT license.
